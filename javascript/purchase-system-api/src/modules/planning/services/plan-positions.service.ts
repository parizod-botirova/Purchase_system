import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { SequencesService } from '@modules/core/services/sequences.service.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import type { PlanPositionRow } from '../entities/planning.entity.js';
import { PlanItemDecisionsRepository } from '../repositories/plan-item-decisions.repository.js';
import { PlanItemsRepository, type NewPlanItem } from '../repositories/plan-items.repository.js';
import { PlanPositionsRepository } from '../repositories/plan-positions.repository.js';
import { PlanYearsRepository } from '../repositories/plan-years.repository.js';
import type {
  CreatePlanPositionInput,
  ListPlanPositionsQuery,
  UpdatePlanPositionInput,
} from '../validators/plan-positions.validator.js';

const AGGREGATE = 'plan_position';
const NO_DEPARTMENT = '00000000-0000-0000-0000-000000000000';

type QuarterItem = { quarter: number; planned_amount_minor: number };

@Injectable()
export class PlanPositionsService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly positions: PlanPositionsRepository,
    private readonly items: PlanItemsRepository,
    private readonly decisions: PlanItemDecisionsRepository,
    private readonly planYears: PlanYearsRepository,
    private readonly sequences: SequencesService,
    private readonly outbox: OutboxRepository,
  ) {}

  /** Enforces read access (`plan:read` OR `plan:read:own_department`) and returns the scope:
   * `undefined` = sees all; a department id = own-department only. */
  private async scopeDepartment(actor: AuthUser): Promise<string | undefined> {
    if (actor.permissions.includes('plan:read')) return undefined;
    if (actor.permissions.includes('plan:read:own_department'))
      return (await this.positions.departmentOfUser(actor.id)) ?? NO_DEPARTMENT;
    throw new AppError(ErrorCode.PERMISSION_DENIED);
  }

  async list(
    query: ListPlanPositionsQuery,
    actor: AuthUser,
  ): Promise<{ items: PlanPositionRow[]; page: number; limit: number; total: number }> {
    const scope = await this.scopeDepartment(actor);
    const { items, total } = await this.positions.list({
      planYearId: query.plan_year_id,
      departmentId: scope ?? query.department_id,
      status: query.status,
      search: query.search,
      unplanned: query.unplanned,
      overdue: query.overdue,
      startable: query.startable,
      sort: query.sort,
      order: query.order,
      page: query.page,
      limit: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async stats(
    planYearId: string | undefined,
    actor: AuthUser,
  ): Promise<{ total: number; approved: number; draft: number; cancelled: number }> {
    const scope = await this.scopeDepartment(actor);
    return this.positions.stats(planYearId, scope ?? undefined);
  }

  async card(id: string, actor: AuthUser): Promise<Record<string, unknown>> {
    const position = await this.positions.findById(id);
    if (!position) throw new AppError(ErrorCode.PLAN_POSITION_NOT_FOUND);
    const scope = await this.scopeDepartment(actor);
    if (scope && position.department_id !== scope)
      throw new AppError(ErrorCode.PLAN_POSITION_NOT_FOUND);
    return {
      ...position,
      items: await this.items.itemsOf(id),
      decisions: await this.decisions.list({ positionId: id }),
    };
  }

  async create(input: CreatePlanPositionInput, actorId: string): Promise<Record<string, unknown>> {
    const year = await this.planYears.findById(input.plan_year_id);
    if (!year) throw new AppError(ErrorCode.PLAN_YEAR_NOT_FOUND);
    if (year.status === 'closed') throw new AppError(ErrorCode.PLAN_YEAR_CLOSED);
    this.assertQuartersSum(input.estimated_amount_minor, input.items);

    // A collecting year gets annual-plan positions (RJ-…, draft until BD approves the year); an
    // approved year gets unplanned positions (RT-…, approved on entry, "Rejaga yangi kiritilgan").
    const unplanned = year.status === 'approved';
    const id = await this.db.transaction(async (tx) => {
      const number = await this.sequences.next(tx, unplanned ? 'RT' : 'RJ', year.year, 5);
      const posId = await this.positions.create(tx, {
        number,
        plan_year_id: input.plan_year_id,
        department_id: input.department_id,
        name_uz: input.name_uz,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
        quantity: input.quantity ?? null,
        estimated_amount_minor: input.estimated_amount_minor,
        added_after_approval: unplanned,
        created_by: actorId,
      });
      await this.items.insert(tx, posId, this.itemNumbers(number, input.items));
      await this.outbox.add(tx, AGGREGATE, 'PlanPositionCreated', {
        plan_position_id: posId,
        created_by: actorId,
      });
      return posId;
    });
    return this.cardUnscoped(id);
  }

  async update(
    id: string,
    input: UpdatePlanPositionInput,
  ): Promise<Record<string, unknown>> {
    const position = await this.positions.findById(id);
    if (!position) throw new AppError(ErrorCode.PLAN_POSITION_NOT_FOUND);
    if (position.status !== 'draft') throw new AppError(ErrorCode.PLAN_POSITION_NOT_DRAFT);
    if (input.estimated_amount_minor !== undefined && input.items !== undefined)
      this.assertQuartersSum(input.estimated_amount_minor, input.items);

    await this.db.transaction(async (tx) => {
      await this.positions.update(tx, id, {
        name_uz: input.name_uz ?? null,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
        quantity: input.quantity ?? null,
        department_id: input.department_id ?? null,
        estimated_amount_minor: input.estimated_amount_minor ?? null,
      });
      if (input.items) {
        await this.items.deleteForPosition(tx, id);
        await this.items.insert(tx, id, this.itemNumbers(position.number, input.items));
      }
    });
    return this.cardUnscoped(id);
  }

  async cancel(
    id: string,
    reason: string | undefined,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const position = await this.positions.findById(id);
    if (!position) throw new AppError(ErrorCode.PLAN_POSITION_NOT_FOUND);
    if (position.status !== 'draft') throw new AppError(ErrorCode.PLAN_POSITION_NOT_DRAFT);
    if (!reason) throw new AppError(ErrorCode.REASON_REQUIRED);
    await this.db.transaction(async (tx) => {
      await this.positions.cancel(tx, id, reason);
      await this.outbox.add(tx, AGGREGATE, 'PlanPositionCancelled', {
        plan_position_id: id,
        cancelled_by: actorId,
      });
    });
    return this.cardUnscoped(id);
  }

  async approve(id: string, actorId: string): Promise<Record<string, unknown>> {
    const position = await this.positions.findById(id);
    if (!position) throw new AppError(ErrorCode.PLAN_POSITION_NOT_FOUND);
    if (position.status !== 'draft') throw new AppError(ErrorCode.PLAN_POSITION_NOT_DRAFT);
    await this.db.transaction(async (tx) => {
      await this.positions.approve(tx, id, actorId);
      await this.outbox.add(tx, AGGREGATE, 'PlanPositionApproved', {
        plan_position_id: id,
        approved_by: actorId,
      });
    });
    return this.cardUnscoped(id);
  }

  private assertQuartersSum(estimated: number, items: QuarterItem[]): void {
    const sum = items.reduce((acc, i) => acc + i.planned_amount_minor, 0);
    if (sum !== estimated) throw new AppError(ErrorCode.QUARTERS_SUM_MISMATCH);
  }

  private itemNumbers(positionNumber: string, items: QuarterItem[]): NewPlanItem[] {
    return items.map((i) => ({
      number: `${positionNumber}-${i.quarter}`,
      quarter: i.quarter,
      planned_amount_minor: i.planned_amount_minor,
    }));
  }

  private async cardUnscoped(id: string): Promise<Record<string, unknown>> {
    const position = await this.positions.findById(id);
    if (!position) throw new AppError(ErrorCode.PLAN_POSITION_NOT_FOUND);
    return { ...position, items: await this.items.itemsOf(id) };
  }
}
