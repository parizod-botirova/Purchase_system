import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { SequencesService } from '@modules/core/services/sequences.service.js';
import { NotificationsService } from '@modules/notification/services/notifications.service.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import type { PurchaseRow } from '../entities/procurement.entity.js';
import { CheckpointsRepository } from '../repositories/checkpoints.repository.js';
import { FulfilmentRepository } from '../repositories/fulfilment.repository.js';
import { PurchaseMoneyRepository } from '../repositories/purchase-money.repository.js';
import { PurchaseRecordsRepository } from '../repositories/purchase-records.repository.js';
import { PurchasesRepository } from '../repositories/purchases.repository.js';
import { StageConfigRepository } from '../repositories/stage-config.repository.js';
import { StagesRepository } from '../repositories/stages.repository.js';
import { StagesService } from './stages.service.js';
import type {
  AllocationInput,
  ApproveInput,
  CommentInput,
  CompleteInput,
  ContractInput,
  ContractPriceInput,
  CreatePurchaseInput,
  DeliveryDateInput,
  DocumentInput,
  ExchangeInput,
  GoodsStatusInput,
  ListPurchasesQuery,
  ReasonInput,
  ReferencePriceInput,
  ReportStatusInput,
} from '../validators/purchases.validator.js';

const AGGREGATE = 'purchase';
const NO_DEPARTMENT = '00000000-0000-0000-0000-000000000000';

@Injectable()
export class PurchasesService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly purchases: PurchasesRepository,
    private readonly purchaseStages: StagesRepository,
    private readonly purchaseCheckpoints: CheckpointsRepository,
    private readonly definitions: StageConfigRepository,
    private readonly money: PurchaseMoneyRepository,
    private readonly fulfilment: FulfilmentRepository,
    private readonly records: PurchaseRecordsRepository,
    private readonly stages: StagesService,
    private readonly sequences: SequencesService,
    private readonly outbox: OutboxRepository,
    private readonly notifications: NotificationsService,
  ) {}

  private async scope(actor: AuthUser): Promise<string | undefined> {
    if (actor.permissions.includes('purchases:read')) return undefined;
    if (actor.permissions.includes('purchases:read:own_department'))
      return (await this.purchases.departmentOfUser(actor.id)) ?? NO_DEPARTMENT;
    throw new AppError(ErrorCode.PERMISSION_DENIED);
  }

  async start(input: CreatePurchaseInput, actor: AuthUser): Promise<Record<string, unknown>> {
    const info = await this.purchases.planItemInfo(input.plan_item_id);
    if (!info) throw new AppError(ErrorCode.PLAN_ITEM_NOT_FOUND);
    if (info.plan_status !== 'approved' || info.year_status === 'closed')
      throw new AppError(ErrorCode.PLAN_NOT_APPROVED);
    if (info.item_status === 'cancelled') throw new AppError(ErrorCode.PLAN_ITEM_CANCELLED);
    // Quarter ended without a purchase: the General Director decides first (Part B §1a).
    if (info.overdue) throw new AppError(ErrorCode.PLAN_ITEM_OVERDUE);
    // Step 1 opens only with the department's report and specification (decision 2026-11-25).
    // An unplanned (RT-…) item may also carry the General Director's resolution (optional).
    const startDocs = [
      input.report_file_id,
      input.specification_file_id,
      ...(input.resolution_file_id ? [input.resolution_file_id] : []),
    ];
    if (
      !input.report_file_id ||
      !input.specification_file_id ||
      new Set(startDocs).size !== startDocs.length ||
      (await this.records.countFiles(startDocs as string[])) !== startDocs.length
    )
      throw new AppError(ErrorCode.START_DOCUMENTS_REQUIRED);
    if (!actor.permissions.includes('purchases:create')) {
      if (!actor.permissions.includes('purchases:create:own_department'))
        throw new AppError(ErrorCode.PERMISSION_DENIED);
      const dept = await this.purchases.departmentOfUser(actor.id);
      if (dept !== info.department_id) throw new AppError(ErrorCode.PERMISSION_DENIED);
    }

    const id = await this.db.transaction(async (tx) => {
      const year = new Date().getUTCFullYear();
      const number = await this.sequences.next(tx, 'XR', year, 6);
      let purchaseId: string;
      try {
        purchaseId = await this.purchases.create(tx, {
          number,
          plan_item_id: input.plan_item_id,
          department_id: info.department_id,
          method: input.method,
          started_by: actor.id,
        });
      } catch (err) {
        if (err instanceof Error && /uq_purchases_plan_item_active/.test(err.message))
          throw new AppError(ErrorCode.PLAN_ITEM_TAKEN);
        throw err;
      }
      const due = await this.stages.seedStages(tx, purchaseId);
      await this.purchases.setOverallDue(tx, purchaseId, due);
      await this.records.insertDocument(tx, purchaseId, 'report', input.report_file_id as string, actor.id);
      await this.records.insertDocument(
        tx,
        purchaseId,
        'specification',
        input.specification_file_id as string,
        actor.id,
      );
      if (input.resolution_file_id)
        await this.records.insertDocument(tx, purchaseId, 'resolution', input.resolution_file_id, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'PurchaseStarted', { purchase_id: purchaseId });
      return purchaseId;
    });
    return this.detailById(id);
  }

  async list(query: ListPurchasesQuery, actor: AuthUser): Promise<{ items: Record<string, unknown>[]; page: number; limit: number; total: number }> {
    const scope = await this.scope(actor);
    const { items, total } = await this.purchases.list({
      stage: query.stage,
      status: query.status,
      method: query.method,
      departmentId: scope ?? query.department_id,
      search: query.search,
      sort: query.sort,
      order: query.order,
      page: query.page,
      limit: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async stats(
    actor: AuthUser,
  ): Promise<{ total: number; active: number; completed: number; overdue: number }> {
    const scope = await this.scope(actor);
    return this.purchases.stats(scope ?? undefined);
  }

  async detailByNumber(number: string, actor: AuthUser): Promise<Record<string, unknown>> {
    const purchase = await this.purchases.findByNumber(number);
    if (!purchase) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    const scope = await this.scope(actor);
    if (scope && purchase.department_id !== scope) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    return this.buildDetail(purchase);
  }

  async detailById(id: string): Promise<Record<string, unknown>> {
    const purchase = await this.purchases.findById(id);
    if (!purchase) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    return this.buildDetail(purchase);
  }

  private async buildDetail(purchase: PurchaseRow): Promise<Record<string, unknown>> {
    const [info, stages, checkpoints, allocation, contract, exchange, delivery, closure, comments, documents] =
      await Promise.all([
        this.purchases.infoOf(purchase.id),
        this.purchaseStages.stagesOf(purchase.id),
        this.purchaseCheckpoints.checkpointsOf(purchase.id),
        this.money.allocationOf(purchase.id),
        this.money.contractOf(purchase.id),
        this.money.exchangeOf(purchase.id),
        this.fulfilment.deliveryOf(purchase.id),
        this.fulfilment.closureOf(purchase.id),
        this.records.commentsOf(purchase.id),
        this.records.documentsOf(purchase.id),
      ]);
    return { ...purchase, ...info, stages, checkpoints, allocation, contract, exchange, delivery, closure, comments, documents };
  }

  /** Run a mutation inside the version-locked transaction, then return the fresh detail. */
  private async mutate(
    id: string,
    version: number,
    stageNo: number | null,
    fn: (tx: import('@shared/types/sql.types.js').Sql, purchase: PurchaseRow) => Promise<void>,
    advance = true,
  ): Promise<Record<string, unknown>> {
    await this.db.transaction(async (tx) => {
      const purchase = await this.purchases.lockForUpdate(tx, id, version);
      if (purchase.status !== 'active' && purchase.status !== 'returned')
        throw new AppError(ErrorCode.STAGE_NOT_CURRENT);
      if (stageNo !== null && purchase.current_stage_no !== stageNo)
        throw new AppError(ErrorCode.STAGE_NOT_CURRENT);
      await fn(tx, purchase);
      await this.purchases.bumpVersion(tx, id);
      if (advance) await this.stages.tryAdvance(tx, purchase);
    });
    return this.detailById(id);
  }

  referencePrice(id: string, body: ReferencePriceInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(id, body.version, 2, async (tx, purchase) => {
      if (!(await this.records.hasDocument(id, 'price_reference')))
        throw new AppError(ErrorCode.REFERENCES_REQUIRED);
      await this.money.upsertAllocation(tx, id, { reference_price_minor: body.reference_price_minor });
      await this.purchaseCheckpoints.mark(tx, id, 'references_submitted', purchase.trade_attempt, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'ReferencesSubmitted', { purchase_id: id });
      // §5b: references submitted hands the purchase to the economist to allocate + approve.
      await this.notifications.notify(tx, {
        kind: 'step_assigned',
        permission: 'purchases:approve',
        entity_type: 'purchase',
        entity_id: id,
        params: { stage_no: 2 },
        actor_id: actor.id,
      });
    });
  }

  allocation(id: string, body: AllocationInput): Promise<Record<string, unknown>> {
    return this.mutate(id, body.version, 2, async (tx) => {
      await this.money.upsertAllocation(tx, id, {
        budget_code: body.budget_code,
        max_price_minor: body.max_price_minor,
        financing: body.financing ?? null,
      });
    });
  }

  approve(id: string, body: ApproveInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(id, body.version, 2, async (tx) => {
      if (body.over_budget_comment)
        await this.money.upsertAllocation(tx, id, { over_budget_comment: body.over_budget_comment });
      await this.money.approveAllocation(tx, id, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'PurchaseApproved', { purchase_id: id });
    });
  }

  returnToXt(id: string, body: ReasonInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(
      id,
      body.version,
      2,
      async (tx, purchase) => {
        await this.purchases.setStatus(tx, id, 'returned', body.reason, actor.id);
        await this.money.clearReferences(tx, id);
        await this.purchaseCheckpoints.revoke(tx, id, 'references_submitted', purchase.trade_attempt, body.reason, actor.id);
        await this.outbox.add(tx, AGGREGATE, 'PurchaseReturned', { purchase_id: id });
        // §5b: a stage-2 return sends the purchase back to the procurement officers.
        await this.notifications.notify(tx, {
          kind: 'purchase_returned',
          permission: 'purchases:create',
          entity_type: 'purchase',
          entity_id: id,
          params: { stage_no: 2 },
          actor_id: actor.id,
        });
      },
      false,
    );
  }

  contractPrice(id: string, body: ContractPriceInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(id, body.version, 4, async (tx, purchase) => {
      const max = await this.money.maxPrice(id);
      if (max !== null && body.contract_price_minor > max)
        throw new AppError(ErrorCode.CONTRACT_PRICE_EXCEEDS_MAX);
      await this.money.upsertContract(tx, id, { contract_price_minor: body.contract_price_minor });
      await this.purchaseCheckpoints.mark(tx, id, 'winner_determined', purchase.trade_attempt, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'ContractPriceSet', { purchase_id: id });
    });
  }

  contract(id: string, body: ContractInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(id, body.version, 5, async (tx, purchase) => {
      await this.money.upsertContract(tx, id, {
        resolution_date: body.resolution_date,
        payment_term_days: body.payment_term_days,
        contract_file_id: body.contract_file_id ?? null,
      });
      await this.purchaseCheckpoints.mark(tx, id, 'contract_uploaded', purchase.trade_attempt, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'ContractUploaded', { purchase_id: id });
    });
  }

  deliveryDate(id: string, body: DeliveryDateInput): Promise<Record<string, unknown>> {
    return this.mutate(id, body.version, 7, async (tx) => {
      await this.fulfilment.upsertDelivery(tx, id, { delivery_due_date: body.delivery_due_date });
      await this.outbox.add(tx, AGGREGATE, 'DeliveryDateSet', { purchase_id: id });
    });
  }

  goodsStatus(id: string, body: GoodsStatusInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(id, body.version, 8, async (tx, purchase) => {
      if (!body.compliant && !body.comment) throw new AppError(ErrorCode.REASON_REQUIRED);
      await this.fulfilment.upsertDelivery(tx, id, {
        goods_compliant: body.compliant,
        goods_comment: body.comment ?? null,
      });
      // Process doc v1.2 §Step 8: non-compliant goods are returned to the seller. Only
      // "goods arrived" stays ticked; the stage waits until the resent goods are accepted.
      // The comment is also kept in the insert-only history (the delivery row is overwritten).
      if (body.comment) await this.records.insertComment(tx, id, body.comment, 8, actor.id);
      if (body.compliant)
        await this.purchaseCheckpoints.mark(tx, id, 'goods_compliant', purchase.trade_attempt, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'GoodsStatusSet', { purchase_id: id, compliant: body.compliant });
    });
  }

  reportStatus(id: string, body: ReportStatusInput): Promise<Record<string, unknown>> {
    return this.mutate(
      id,
      body.version,
      10,
      async (tx) => {
        await this.fulfilment.upsertClosure(tx, id, {
          report_status: body.report_status,
          commission_minor: body.commission_minor ?? null,
          refund_minor: body.refund_minor ?? null,
        });
      },
      false,
    );
  }

  exchange(id: string, body: ExchangeInput, actor: AuthUser): Promise<string> {
    return this.db.transaction(async (tx) => {
      const purchase = await this.purchases.lockForUpdate(tx, id, body.version);
      const txId = await this.money.insertExchange(tx, id, body.kind, body.amount_minor, purchase.trade_attempt, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'ExchangeRecorded', { purchase_id: id, kind: body.kind });
      await this.purchases.bumpVersion(tx, id);
      return txId;
    });
  }

  complete(id: string, body: CompleteInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(
      id,
      body.version,
      10,
      async (tx, purchase) => {
        const balance = await this.money.exchangeBalance(id);
        if (balance !== 0 && !body.comment) throw new AppError(ErrorCode.EXCHANGE_UNBALANCED);
        if (body.comment)
          await this.records.insertComment(tx, id, body.comment, 10, actor.id);
        await this.purchaseCheckpoints.mark(tx, id, 'purchase_completed', purchase.trade_attempt, actor.id);
        await this.purchaseStages.finishStage(tx, id, 10);
        await this.fulfilment.completeClosure(tx, id, actor.id);
        await this.purchases.setStatus(tx, id, 'completed', null, actor.id);
        await this.outbox.add(tx, AGGREGATE, 'PurchaseCompleted', { purchase_id: id });
      },
      false,
    );
  }

  stop(id: string, body: ReasonInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(
      id,
      body.version,
      null,
      async (tx, purchase) => {
        const paid = (await this.purchaseCheckpoints.activeCheckpointCodes(id, purchase.trade_attempt)).includes(
          'contract_account_closed',
        );
        if (paid) throw new AppError(ErrorCode.ALREADY_PAID);
        await this.purchases.setStatus(tx, id, 'stopped', body.reason, actor.id);
        await this.outbox.add(tx, AGGREGATE, 'PurchaseStopped', { purchase_id: id });
      },
      false,
    );
  }

  repeatTrade(id: string, body: ReasonInput, actor: AuthUser): Promise<Record<string, unknown>> {
    return this.mutate(
      id,
      body.version,
      null,
      async (tx, purchase) => {
        if (purchase.current_stage_no < 3 || purchase.current_stage_no > 5)
          throw new AppError(ErrorCode.REPEAT_TRADE_WRONG_STAGE);
        const nextAttempt = purchase.trade_attempt + 1;
        await this.purchaseStages.resetStagesFrom(tx, id, 2);
        await this.purchaseStages.startStage(tx, id, 3, await this.stages.computeDue(id, 3));
        await this.purchases.setCurrentStage(tx, id, 3, nextAttempt);
        await this.records.insertComment(tx, id, body.reason, purchase.current_stage_no, actor.id);
        await this.outbox.add(tx, AGGREGATE, 'TradeRepeated', { purchase_id: id, trade_attempt: nextAttempt });
      },
      false,
    );
  }

  async comment(id: string, body: CommentInput, actor: AuthUser): Promise<Record<string, unknown>> {
    const purchase = await this.purchases.findById(id);
    if (!purchase) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    const commentId = await this.db.transaction(async (tx) => {
      const cid = await this.records.insertComment(tx, id, body.body, body.stage_no ?? null, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'PurchaseCommented', { purchase_id: id, comment_id: cid });
      return cid;
    });
    return { id: commentId, purchase_id: id, body: body.body, stage_no: body.stage_no ?? null };
  }

  async document(id: string, body: DocumentInput, actor: AuthUser): Promise<Record<string, unknown>> {
    const purchase = await this.purchases.findById(id);
    if (!purchase) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    const docId = await this.db.transaction(async (tx) => {
      const did = await this.records.insertDocument(tx, id, body.document_kind, body.file_id, actor.id);
      await this.outbox.add(tx, AGGREGATE, 'DocumentAttached', { purchase_id: id, document_id: did });
      return did;
    });
    return { id: docId, purchase_id: id, document_kind: body.document_kind, file_id: body.file_id };
  }

  async stageConfig(): Promise<Record<string, unknown>> {
    const [stages, checkpoints, required_documents, deadlines] = await Promise.all([
      this.definitions.stageDefinitions(),
      this.definitions.checkpointDefinitions(),
      this.definitions.requiredDocuments(),
      this.definitions.stageDeadlines(),
    ]);
    return { stages, checkpoints, required_documents, deadlines };
  }

  async updateStageDeadline(stageNo: number, normDays: number, actorId: string): Promise<Record<string, unknown>> {
    await this.definitions.updateStageDeadline(stageNo, normDays, actorId);
    return { stage_no: stageNo, norm_days: normDays };
  }
}
