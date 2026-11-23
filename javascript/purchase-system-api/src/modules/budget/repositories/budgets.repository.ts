import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { BudgetBreakdownRow, DepartmentBudgetRow } from '../entities/budget.entity.js';

/** Department budgets: the allocated amount is always derived from approved plan positions
 * (FEAT-05) at query time, joined to the optional cap/code in `department_budget_caps`. */
@Injectable()
export class BudgetsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  /** Every active department with its derived allocated amount, cap and code for the year. */
  async listForYear(year: number): Promise<DepartmentBudgetRow[]> {
    return this.db.query<DepartmentBudgetRow[]>(
      `SELECT d.id AS department_id, d.slug, d.name_uz, d.name_ru, d.name_en,
              COALESCE((SELECT sum(pp.estimated_amount_minor)
                          FROM plan_positions pp
                          JOIN plan_years py ON py.id = pp.plan_year_id
                         WHERE pp.department_id = d.id AND pp.status = 'approved' AND py.year = $1),
                       0)::text AS allocated_amount_minor,
              c.cap_amount_minor::text AS cap_amount_minor, c.budget_code
         FROM departments d
         LEFT JOIN department_budget_caps c ON c.department_id = d.id AND c.year = $1
        WHERE d.is_active = true
        ORDER BY d.name_uz`,
      [year],
    );
  }

  /** One department's derived budget for the year (null when the department does not exist). */
  async forDepartment(departmentId: string, year: number): Promise<DepartmentBudgetRow | null> {
    const rows = await this.db.query<DepartmentBudgetRow[]>(
      `SELECT d.id AS department_id, d.slug, d.name_uz, d.name_ru, d.name_en,
              COALESCE((SELECT sum(pp.estimated_amount_minor)
                          FROM plan_positions pp
                          JOIN plan_years py ON py.id = pp.plan_year_id
                         WHERE pp.department_id = d.id AND pp.status = 'approved' AND py.year = $2),
                       0)::text AS allocated_amount_minor,
              c.cap_amount_minor::text AS cap_amount_minor, c.budget_code
         FROM departments d
         LEFT JOIN department_budget_caps c ON c.department_id = d.id AND c.year = $2
        WHERE d.id = $1`,
      [departmentId, year],
    );
    return rows[0] ?? null;
  }

  /** The approved plan positions that make up a department's allocated amount for the year. */
  async breakdown(departmentId: string, year: number): Promise<BudgetBreakdownRow[]> {
    return this.db.query<BudgetBreakdownRow[]>(
      `SELECT pp.id, pp.number, pp.name_uz, pp.name_ru, pp.name_en,
              pp.estimated_amount_minor::text AS estimated_amount_minor
         FROM plan_positions pp
         JOIN plan_years py ON py.id = pp.plan_year_id
        WHERE pp.department_id = $1 AND pp.status = 'approved' AND py.year = $2
        ORDER BY pp.number`,
      [departmentId, year],
    );
  }

  async departmentExists(departmentId: string): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM departments WHERE id = $1 LIMIT 1`,
      [departmentId],
    );
    return rows.length > 0;
  }
}
