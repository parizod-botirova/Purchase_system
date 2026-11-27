import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { NotificationsService } from '@modules/notification/services/notifications.service.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import { CronProvider } from '@shared/providers/cron.provider.js';
import type { Sql } from '@shared/types/sql.types.js';
import {
  PlanItemDecisionsRepository,
  type DecisionItemInfo,
  type DecisionListRow,
} from '../repositories/plan-item-decisions.repository.js';
import type {
  DecidePlanItemDecisionInput,
  ProposePlanItemDecisionInput,
} from '../validators/plan-item-decisions.validator.js';

const AGGREGATE = 'plan_item_decision';
const PROPOSE_PERMISSION = 'plan_decisions:create';
const DECIDE_PERMISSION = 'plan_decisions:decide';

/**
 * Overdue plan items (Part B §1a, developer decision 2026-11-23). When a quarter ends and one of
 * its items has no purchase, the item is "overdue" and cannot be started. XT proposes one of:
 * continue (start late), move (to the current or a later quarter of the same year), or cancel.
 * The General Director approves (the change is applied) or rejects (the item stays overdue; XT
 * may propose again). No deadline for the decision.
 */
@Injectable()
export class PlanItemDecisionsService implements OnModuleInit {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly decisions: PlanItemDecisionsRepository,
    private readonly notifications: NotificationsService,
    private readonly outbox: OutboxRepository,
    private readonly cron: CronProvider,
  ) {}

  onModuleInit(): void {
    // 08:00 on the first day of each quarter: report the items the ended quarter left overdue.
    this.cron.register('plan_items_overdue', '0 8 1 1,4,7,10 *', async () => {
      await this.notifyQuarterEnd();
    });
  }

  async propose(
    planItemId: string,
    input: ProposePlanItemDecisionInput,
    actorId: string,
  ): Promise<DecisionListRow> {
    const id = await this.db.transaction(async (tx) => {
      const item = await this.decisions.itemInfo(planItemId, tx);
      if (!item) throw new AppError(ErrorCode.PLAN_ITEM_NOT_FOUND);
      if (item.item_status === 'cancelled') throw new AppError(ErrorCode.PLAN_ITEM_CANCELLED);
      if (!item.overdue) throw new AppError(ErrorCode.PLAN_ITEM_NOT_OVERDUE);
      if (await this.decisions.hasOpenProposal(planItemId, tx))
        throw new AppError(ErrorCode.PLAN_DECISION_PENDING);
      const target = input.kind === 'move' ? (input.target_quarter ?? null) : null;
      if (input.kind === 'move') this.assertMoveTarget(item, target);

      const decisionId = await this.decisions.insertProposal(tx, {
        plan_item_id: planItemId,
        kind: input.kind,
        from_quarter: item.quarter,
        target_quarter: target,
        amount_minor: item.planned_amount_minor,
        comment: input.comment,
        proposed_by: actorId,
      });
      await this.outbox.add(tx, AGGREGATE, 'PlanItemDecisionProposed', {
        plan_item_decision_id: decisionId,
        plan_item_id: planItemId,
        kind: input.kind,
        proposed_by: actorId,
      });
      await this.notifications.notify(tx, {
        kind: 'plan_decision_proposed',
        permission: DECIDE_PERMISSION,
        entity_type: 'plan_position',
        entity_id: item.plan_position_id,
        actor_id: actorId,
        params: {
          item_number: item.item_number,
          position_name: item.position_name_uz,
          decision: input.kind,
          target_quarter: target,
        },
      });
      return decisionId;
    });
    return this.row(id);
  }

  async approve(
    id: string,
    input: DecidePlanItemDecisionInput,
    actorId: string,
  ): Promise<DecisionListRow> {
    await this.db.transaction(async (tx) => {
      const decision = await this.lockProposed(tx, id);
      const item = await this.decisions.itemInfo(decision.plan_item_id, tx);
      if (!item) throw new AppError(ErrorCode.PLAN_ITEM_NOT_FOUND);
      // The situation may have changed since the proposal (e.g. the year was closed).
      if (item.item_status === 'cancelled') throw new AppError(ErrorCode.PLAN_ITEM_CANCELLED);
      if (!item.overdue) throw new AppError(ErrorCode.PLAN_ITEM_NOT_OVERDUE);

      let positionCancelled = false;
      if (decision.kind === 'continue') {
        await this.decisions.applyContinue(tx, decision.plan_item_id);
      } else if (decision.kind === 'move') {
        this.assertMoveTarget(item, decision.target_quarter);
        await this.decisions.applyMove(tx, decision.plan_item_id, decision.target_quarter!);
      } else {
        positionCancelled = await this.decisions.applyCancel(
          tx,
          decision.plan_item_id,
          input.comment ?? decision.proposal_comment,
        );
      }
      await this.decisions.decide(tx, id, 'approved', input.comment ?? null, actorId);
      await this.outbox.add(tx, AGGREGATE, 'PlanItemDecisionApproved', {
        plan_item_decision_id: id,
        plan_item_id: decision.plan_item_id,
        kind: decision.kind,
        position_cancelled: positionCancelled,
        decided_by: actorId,
      });
      await this.notifyProposer(tx, decision.proposed_by, item, decision.kind, 'approved', actorId);
    });
    return this.row(id);
  }

  async reject(
    id: string,
    input: DecidePlanItemDecisionInput,
    actorId: string,
  ): Promise<DecisionListRow> {
    if (!input.comment) throw new AppError(ErrorCode.REASON_REQUIRED);
    await this.db.transaction(async (tx) => {
      const decision = await this.lockProposed(tx, id);
      const item = await this.decisions.itemInfo(decision.plan_item_id);
      await this.decisions.decide(tx, id, 'rejected', input.comment!, actorId);
      await this.outbox.add(tx, AGGREGATE, 'PlanItemDecisionRejected', {
        plan_item_decision_id: id,
        plan_item_id: decision.plan_item_id,
        decided_by: actorId,
      });
      if (item)
        await this.notifyProposer(tx, decision.proposed_by, item, decision.kind, 'rejected', actorId);
    });
    return this.row(id);
  }

  list(filter: { positionId?: string; status?: string }): Promise<DecisionListRow[]> {
    return this.decisions.list(filter);
  }

  /** Quarter-start reminder: tells XT and BD how many items the ended quarter left overdue. */
  async notifyQuarterEnd(today = new Date(Date.now() + 5 * 3_600_000)): Promise<number> {
    const month = today.getUTCMonth(); // 0, 3, 6, 9 on the first day of a quarter
    const year = month === 0 ? today.getUTCFullYear() - 1 : today.getUTCFullYear();
    const quarter = month === 0 ? 4 : month / 3;
    const count = await this.decisions.countOverdue(year, quarter);
    if (count === 0) return 0;
    return this.db.transaction(async (tx) => {
      let sent = 0;
      for (const permission of [PROPOSE_PERMISSION, DECIDE_PERMISSION]) {
        const ids = await this.notifications.notify(tx, {
          kind: 'plan_items_overdue',
          permission,
          entity_type: null,
          entity_id: null,
          params: { year, quarter, count },
        });
        sent += ids.length;
      }
      return sent;
    });
  }

  /** A move goes to the current or a later quarter of the same year, onto a free quarter. */
  private assertMoveTarget(item: DecisionItemInfo, target: number | null): void {
    if (
      target === null ||
      target <= item.quarter ||
      target < item.current_quarter ||
      target > 4 ||
      item.taken_quarters.includes(target)
    )
      throw new AppError(ErrorCode.PLAN_DECISION_BAD_QUARTER);
  }

  private async lockProposed(tx: Sql, id: string) {
    const decision = await this.decisions.lock(tx, id);
    if (!decision) throw new AppError(ErrorCode.PLAN_DECISION_NOT_FOUND);
    if (decision.status !== 'proposed') throw new AppError(ErrorCode.PLAN_DECISION_NOT_PROPOSED);
    return decision;
  }

  private async notifyProposer(
    tx: Sql,
    proposedBy: string,
    item: DecisionItemInfo,
    kind: string,
    outcome: 'approved' | 'rejected',
    actorId: string,
  ): Promise<void> {
    await this.notifications.notify(tx, {
      kind: 'plan_decision_made',
      user_ids: [proposedBy],
      entity_type: 'plan_position',
      entity_id: item.plan_position_id,
      actor_id: actorId,
      params: {
        item_number: item.item_number,
        position_name: item.position_name_uz,
        decision: kind,
        outcome,
      },
    });
  }

  private async row(id: string): Promise<DecisionListRow> {
    const row = await this.decisions.findListRow(id);
    if (!row) throw new AppError(ErrorCode.PLAN_DECISION_NOT_FOUND);
    return row;
  }
}
