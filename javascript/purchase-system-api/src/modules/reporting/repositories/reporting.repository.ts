import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type {
  DashboardKpisRow,
  DepartmentSpendRow,
  PlanByQuarterRow,
  PurchaseOverviewRow,
  PurchasesByStageRow,
} from '../entities/reporting.entity.js';

/** Read-only reporting over the FEAT-05..08 views (no writes). */
@Injectable()
export class ReportingRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  /** The scalar dashboard KPIs (Part B §5c), one row. */
  async kpis(): Promise<DashboardKpisRow> {
    const rows = await this.db.query<DashboardKpisRow[]>(
      `SELECT open_issues::int, issues_past_due::int, purchases_paused::int,
              total_paused_working_days::int, issues_solved_this_month::int,
              avg_answer_working_days::float8 AS avg_answer_working_days
         FROM dashboard_kpis_v`,
    );
    return (
      rows[0] ?? {
        open_issues: 0,
        issues_past_due: 0,
        purchases_paused: 0,
        total_paused_working_days: 0,
        issues_solved_this_month: 0,
        avg_answer_working_days: 0,
      }
    );
  }

  /** Positions and purchases per quarter for the current plan year (falls back to the latest). */
  async planByQuarter(): Promise<PlanByQuarterRow[]> {
    return this.db.query<PlanByQuarterRow[]>(
      `SELECT pi.quarter,
              count(DISTINCT pi.plan_position_id)::int AS positions,
              count(DISTINCT pu.id)::int AS purchases
         FROM plan_items pi
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         JOIN plan_years py ON py.id = pp.plan_year_id AND py.year = COALESCE(
           (SELECT year FROM plan_years WHERE year = EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Tashkent'))::int),
           (SELECT max(year) FROM plan_years))
         LEFT JOIN purchases pu ON pu.plan_item_id = pi.id
        GROUP BY pi.quarter
        ORDER BY pi.quarter`,
    );
  }

  /** Active purchases per stage, overdue first. */
  async purchasesByStage(): Promise<PurchasesByStageRow[]> {
    return this.db.query<PurchasesByStageRow[]>(
      `SELECT current_stage_no AS stage_no, count(*)::int AS count,
              count(*) FILTER (WHERE overdue)::int AS overdue
         FROM purchase_overview_v
        WHERE status = 'active'
        GROUP BY current_stage_no
        ORDER BY count(*) FILTER (WHERE overdue) DESC, current_stage_no`,
    );
  }

  /** Per-department planned/cap/committed/spent for a year (Part B §5a). */
  async departmentSpend(year: number): Promise<DepartmentSpendRow[]> {
    return this.db.query<DepartmentSpendRow[]>(
      `SELECT department_id, slug, name_uz, name_ru, name_en,
              planned_amount_minor::text AS planned_amount_minor,
              cap_amount_minor::text AS cap_amount_minor, budget_code,
              committed_amount_minor::text AS committed_amount_minor,
              spent_amount_minor::text AS spent_amount_minor
         FROM department_spend_v
        WHERE year = $1
        ORDER BY name_uz`,
      [year],
    );
  }

  /** The purchase list (for Excel export), applying the same filters as FEAT-07's list. */
  async purchaseList(filters: {
    stage?: number | null;
    status?: string | null;
    method?: string | null;
    department_id?: string | null;
  }): Promise<PurchaseOverviewRow[]> {
    return this.db.query<PurchaseOverviewRow[]>(
      `SELECT o.id, o.number, o.department_id, o.method, o.status, o.current_stage_no,
              o.overall_due_on::text AS overall_due_on, o.overdue, d.name_uz AS department_name_uz
         FROM purchase_overview_v o
         JOIN departments d ON d.id = o.department_id
        WHERE ($1::smallint IS NULL OR o.current_stage_no = $1)
          AND ($2::text IS NULL OR o.status = $2)
          AND ($3::text IS NULL OR o.method = $3)
          AND ($4::uuid IS NULL OR o.department_id = $4)
        ORDER BY o.number`,
      [filters.stage ?? null, filters.status ?? null, filters.method ?? null, filters.department_id ?? null],
    );
  }
}
