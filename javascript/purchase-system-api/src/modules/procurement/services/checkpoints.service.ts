import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import { NotificationsService } from '@modules/notification/services/notifications.service.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { CheckpointsRepository } from '../repositories/checkpoints.repository.js';
import { PurchaseRecordsRepository } from '../repositories/purchase-records.repository.js';
import { PurchasesRepository } from '../repositories/purchases.repository.js';
import { StageConfigRepository } from '../repositories/stage-config.repository.js';
import type { MarkCheckpointInput, ReasonInput } from '../validators/purchases.validator.js';
import { PurchasesService } from './purchases.service.js';
import { StagesService } from './stages.service.js';

const AGGREGATE = 'purchase';
/** Checkpoints whose tick requires a document to be attached first. */
const DOC_REQUIRED: Record<string, string> = {
  goods_arrived: 'power_of_attorney',
  invoice_closed: 'invoice',
};
/** §5b intra-stage hand-offs: ticking this checkpoint hands the work to another role,
 * identified by the permission of their next step. */
const HANDS_OFF_TO: Record<string, string> = {
  legal_review: 'purchases:update:payment_term', // YR reviewed → XT uploads the contract
  deposit_sent: 'purchases:update:contract_price', // BX paid the deposit → XT records the winner
};

@Injectable()
export class CheckpointsService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly purchases: PurchasesRepository,
    private readonly purchaseCheckpoints: CheckpointsRepository,
    private readonly definitions: StageConfigRepository,
    private readonly records: PurchaseRecordsRepository,
    private readonly stages: StagesService,
    private readonly detail: PurchasesService,
    private readonly outbox: OutboxRepository,
    private readonly notifications: NotificationsService,
  ) {}

  async mark(id: string, body: MarkCheckpointInput, actor: AuthUser): Promise<Record<string, unknown>> {
    const stageNo = await this.definitions.checkpointStage(body.code);
    if (stageNo === null) throw new AppError(ErrorCode.VALIDATION_FAILED);
    if (!actor.permissions.includes(`checkpoints:mark:${body.code}`))
      throw new AppError(ErrorCode.PERMISSION_DENIED);

    await this.db.transaction(async (tx) => {
      const purchase = await this.purchases.lockForUpdate(tx, id, body.version);
      if (purchase.status !== 'active' || purchase.current_stage_no !== stageNo)
        throw new AppError(ErrorCode.STAGE_NOT_CURRENT);
      const need = DOC_REQUIRED[body.code];
      if (need && !(await this.records.hasDocument(id, need)))
        throw new AppError(ErrorCode.CHECKPOINT_REQUIREMENTS_UNMET);
      await this.purchaseCheckpoints.mark(tx, id, body.code, purchase.trade_attempt, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'CheckpointMarked', { purchase_id: id, checkpoint_code: body.code });
      await this.purchases.bumpVersion(tx, id);
      const nextPermission = HANDS_OFF_TO[body.code];
      if (nextPermission)
        await this.notifications.notify(tx, {
          kind: 'step_assigned',
          permission: nextPermission,
          entity_type: 'purchase',
          entity_id: id,
          params: { stage_no: stageNo },
          actor_id: actor.id,
        });
      await this.stages.tryAdvance(tx, purchase);
    });
    return this.detail.detailById(id);
  }

  async untick(id: string, code: string, body: ReasonInput, actor: AuthUser): Promise<Record<string, unknown>> {
    const stageNo = await this.definitions.checkpointStage(code);
    if (stageNo === null) throw new AppError(ErrorCode.VALIDATION_FAILED);
    if (!actor.permissions.includes(`checkpoints:mark:${code}`))
      throw new AppError(ErrorCode.PERMISSION_DENIED);

    await this.db.transaction(async (tx) => {
      const purchase = await this.purchases.lockForUpdate(tx, id, body.version);
      // Only while the checkpoint's stage is still current can it be unticked.
      if (purchase.status !== 'active' || purchase.current_stage_no !== stageNo)
        throw new AppError(ErrorCode.CHECKPOINT_LOCKED);
      const revoked = await this.purchaseCheckpoints.revoke(tx, id, code, purchase.trade_attempt, body.reason, actor.id);
      if (!revoked) throw new AppError(ErrorCode.CHECKPOINT_LOCKED);
      await this.outbox.add(tx, AGGREGATE, 'CheckpointRevoked', { purchase_id: id, checkpoint_code: code });
      await this.purchases.bumpVersion(tx, id);
    });
    return this.detail.detailById(id);
  }
}
