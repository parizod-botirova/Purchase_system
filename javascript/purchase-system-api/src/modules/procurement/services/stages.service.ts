import { Injectable } from '@nestjs/common';
import { WorkCalendarService } from '@modules/organization/services/work-calendar.service.js';
import { NotificationsService } from '@modules/notification/services/notifications.service.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { PurchaseRow } from '../entities/procurement.entity.js';
import { CheckpointsRepository } from '../repositories/checkpoints.repository.js';
import { FulfilmentRepository } from '../repositories/fulfilment.repository.js';
import { PurchaseMoneyRepository } from '../repositories/purchase-money.repository.js';
import { PurchasesRepository } from '../repositories/purchases.repository.js';
import { StageConfigRepository } from '../repositories/stage-config.repository.js';
import { StagesRepository } from '../repositories/stages.repository.js';

const AGGREGATE = 'purchase';

/** §5b: when a stage becomes current, notify the holders of that stage's first step permission.
 * The actor who completed the previous stage never holds the next stage's permission, so no
 * self-notification is possible and the actor need not be threaded here. */
const STAGE_OWNER_PERMISSION: Record<number, string> = {
  3: 'checkpoints:mark:lot_available',
  4: 'checkpoints:mark:deposit_sent',
  5: 'checkpoints:mark:legal_review',
  6: 'checkpoints:mark:contract_account_closed',
  7: 'purchases:update:delivery_date',
  8: 'checkpoints:mark:goods_arrived',
  9: 'checkpoints:mark:invoice_closed',
  10: 'checkpoints:mark:purchase_completed',
};

function todayTashkent(): string {
  return new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);
}
function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The stage-advance engine: a stage is done when its checkpoints are ticked and its
 * stage-specific field requirement is met; the next stage then starts with its deadline. */
@Injectable()
export class StagesService {
  constructor(
    private readonly purchases: PurchasesRepository,
    private readonly purchaseStages: StagesRepository,
    private readonly purchaseCheckpoints: CheckpointsRepository,
    private readonly definitions: StageConfigRepository,
    private readonly money: PurchaseMoneyRepository,
    private readonly fulfilment: FulfilmentRepository,
    private readonly calendar: WorkCalendarService,
    private readonly outbox: OutboxRepository,
    private readonly notifications: NotificationsService,
  ) {}

  private async checkpointsByStage(): Promise<Map<number, string[]>> {
    const defs = await this.definitions.checkpointDefinitions();
    const map = new Map<number, string[]>();
    for (const d of defs) map.set(d.stage_no, [...(map.get(d.stage_no) ?? []), d.code]);
    return map;
  }

  /** The due date for a stage becoming current. */
  async computeDue(purchaseId: string, stageNo: number): Promise<string> {
    const today = todayTashkent();
    if (stageNo === 6) {
      const c = await this.money.contractOf(purchaseId);
      if (c?.resolution_date && c.payment_term_days != null)
        return addDays(c.resolution_date as string, Number(c.payment_term_days));
    }
    if (stageNo === 8) {
      const d = await this.fulfilment.deliveryOf(purchaseId);
      if (d?.delivery_due_date) return d.delivery_due_date as string;
    }
    const norm = await this.definitions.normDays(stageNo);
    const dayKind = await this.definitions.dayKind(stageNo);
    return dayKind === 'calendar_days' ? addDays(today, norm) : this.calendar.addWorkingDays(today, norm);
  }

  private async isCurrentStageComplete(tx: Sql, purchase: PurchaseRow): Promise<boolean> {
    const required = (await this.checkpointsByStage()).get(purchase.current_stage_no) ?? [];
    const active = new Set(
      await this.purchaseCheckpoints.activeCheckpointCodes(purchase.id, purchase.trade_attempt, tx),
    );
    if (!required.every((c) => active.has(c))) return false;
    if (purchase.current_stage_no === 2) {
      const alloc = await this.money.allocationOf(purchase.id, tx);
      return Boolean(alloc?.approved_at);
    }
    if (purchase.current_stage_no === 7) {
      const d = await this.fulfilment.deliveryOf(purchase.id, tx);
      return Boolean(d?.delivery_due_date);
    }
    return true;
  }

  /** Advance one stage if the current one is complete (stage 10 is completed via /complete). */
  async tryAdvance(tx: Sql, purchase: PurchaseRow): Promise<void> {
    if (purchase.status !== 'active') return;
    if (purchase.current_stage_no >= 10) return;
    if (!(await this.isCurrentStageComplete(tx, purchase))) return;
    const next = purchase.current_stage_no + 1;
    await this.purchaseStages.finishStage(tx, purchase.id, purchase.current_stage_no);
    await this.purchaseStages.startStage(tx, purchase.id, next, await this.computeDue(purchase.id, next));
    await this.purchases.setCurrentStage(tx, purchase.id, next);
    await this.outbox.add(tx, AGGREGATE, 'StageAdvanced', { purchase_id: purchase.id, stage_no: next });
    const permission = STAGE_OWNER_PERMISSION[next];
    if (permission)
      await this.notifications.notify(tx, {
        kind: 'step_assigned',
        permission,
        entity_type: 'purchase',
        entity_id: purchase.id,
        params: { stage_no: next },
      });
  }

  /** Seed the per-purchase stage rows: stage 1 done, stage 2 current with its deadline. */
  async seedStages(tx: Sql, purchaseId: string): Promise<string> {
    await this.purchaseStages.insertStage(tx, purchaseId, 1, 'done', null);
    const due = await this.computeDue(purchaseId, 2);
    await this.purchaseStages.insertStage(tx, purchaseId, 2, 'current', due);
    for (let s = 3; s <= 10; s += 1) await this.purchaseStages.insertStage(tx, purchaseId, s, 'pending', null);
    return due;
  }

  today(): string {
    return todayTashkent();
  }
}
