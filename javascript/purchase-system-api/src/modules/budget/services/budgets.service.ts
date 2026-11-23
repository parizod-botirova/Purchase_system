import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { DepartmentBudgetRow } from '../entities/budget.entity.js';
import { BudgetCapsRepository } from '../repositories/budget-caps.repository.js';
import { BudgetsRepository } from '../repositories/budgets.repository.js';
import type { SetCapInput, SetCodeInput } from '../validators/budgets.validator.js';

const AGGREGATE = 'budget';

/** The current calendar year in Asia/Tashkent (the plan-year default). */
function currentYear(): number {
  return Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tashkent', year: 'numeric' }).format(
      new Date(),
    ),
  );
}

function withOverCap(row: DepartmentBudgetRow, year: number): Record<string, unknown> {
  const over_cap =
    row.cap_amount_minor !== null && BigInt(row.allocated_amount_minor) > BigInt(row.cap_amount_minor);
  return { ...row, year, over_cap };
}

@Injectable()
export class BudgetsService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly budgets: BudgetsRepository,
    private readonly caps: BudgetCapsRepository,
    private readonly outbox: OutboxRepository,
  ) {}

  async list(year?: number): Promise<Record<string, unknown>[]> {
    const y = year ?? currentYear();
    const rows = await this.budgets.listForYear(y);
    return rows.map((r) => withOverCap(r, y));
  }

  async forDepartment(departmentId: string, year?: number): Promise<Record<string, unknown>> {
    const y = year ?? currentYear();
    const row = await this.budgets.forDepartment(departmentId, y);
    if (!row) throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);
    const positions = await this.budgets.breakdown(departmentId, y);
    return { ...withOverCap(row, y), positions };
  }

  async setCap(
    departmentId: string,
    input: SetCapInput,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const y = input.year ?? currentYear();
    if (!(await this.budgets.departmentExists(departmentId)))
      throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);
    await this.db.transaction(async (tx) => {
      await this.caps.upsertCap(tx, departmentId, y, input.cap_amount_minor, actorId);
      await this.outbox.add(tx, AGGREGATE, 'BudgetCapSet', {
        department_id: departmentId,
        year: y,
      });
    });
    return this.forDepartment(departmentId, y);
  }

  async setCode(
    departmentId: string,
    input: SetCodeInput,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const y = input.year ?? currentYear();
    if (!(await this.budgets.departmentExists(departmentId)))
      throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);
    await this.db.transaction(async (tx) => {
      await this.caps.upsertCode(tx, departmentId, y, input.budget_code, actorId);
      await this.outbox.add(tx, AGGREGATE, 'BudgetCodeSet', {
        department_id: departmentId,
        year: y,
      });
    });
    return this.forDepartment(departmentId, y);
  }
}
