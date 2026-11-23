import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { PlanYearRow, PlanYearWithTotals } from '../entities/planning.entity.js';
import { PlanYearsRepository } from '../repositories/plan-years.repository.js';
import type { CreatePlanYearInput } from '../validators/plan-years.validator.js';

const AGGREGATE = 'plan_year';

@Injectable()
export class PlanYearsService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly planYears: PlanYearsRepository,
    private readonly outbox: OutboxRepository,
  ) {}

  list(): Promise<PlanYearWithTotals[]> {
    return this.planYears.list();
  }

  async create(input: CreatePlanYearInput): Promise<PlanYearRow> {
    if (await this.planYears.yearExists(input.year))
      throw new AppError(ErrorCode.PLAN_YEAR_EXISTS);
    const id = await this.db.transaction((tx) => this.planYears.create(tx, input.year));
    return this.require(id);
  }

  async approve(id: string, actorId: string): Promise<PlanYearRow> {
    const year = await this.planYears.findById(id);
    if (!year) throw new AppError(ErrorCode.PLAN_YEAR_NOT_FOUND);
    if (year.status !== 'collecting') throw new AppError(ErrorCode.PLAN_YEAR_NOT_COLLECTING);
    await this.db.transaction(async (tx) => {
      await this.planYears.approve(tx, id, actorId);
      await this.outbox.add(tx, AGGREGATE, 'PlanYearApproved', { plan_year_id: id, approved_by: actorId });
    });
    return this.require(id);
  }

  async close(id: string, actorId: string): Promise<PlanYearRow> {
    const year = await this.planYears.findById(id);
    if (!year) throw new AppError(ErrorCode.PLAN_YEAR_NOT_FOUND);
    if (year.status !== 'approved') throw new AppError(ErrorCode.PLAN_YEAR_NOT_APPROVED);
    await this.db.transaction(async (tx) => {
      await this.planYears.close(tx, id);
      await this.outbox.add(tx, AGGREGATE, 'PlanYearClosed', { plan_year_id: id, closed_by: actorId });
    });
    return this.require(id);
  }

  private async require(id: string): Promise<PlanYearRow> {
    const year = await this.planYears.findById(id);
    if (!year) throw new AppError(ErrorCode.PLAN_YEAR_NOT_FOUND);
    return year;
  }
}
