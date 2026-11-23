import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';

/** The optional per-(department, year) cap and budget code. Cap and code share one row; each
 * setter touches only its own column so the other is preserved. */
@Injectable()
export class BudgetCapsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async upsertCap(
    tx: Sql,
    departmentId: string,
    year: number,
    capAmountMinor: number | null,
    setBy: string,
  ): Promise<void> {
    await tx.query(
      `INSERT INTO department_budget_caps (department_id, year, cap_amount_minor, set_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (department_id, year) DO UPDATE
         SET cap_amount_minor = EXCLUDED.cap_amount_minor, set_by = EXCLUDED.set_by, updated_at = now()`,
      [departmentId, year, capAmountMinor, setBy],
    );
  }

  async upsertCode(
    tx: Sql,
    departmentId: string,
    year: number,
    budgetCode: string | null,
    setBy: string,
  ): Promise<void> {
    await tx.query(
      `INSERT INTO department_budget_caps (department_id, year, budget_code, set_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (department_id, year) DO UPDATE
         SET budget_code = EXCLUDED.budget_code, set_by = EXCLUDED.set_by, updated_at = now()`,
      [departmentId, year, budgetCode, setBy],
    );
  }
}
