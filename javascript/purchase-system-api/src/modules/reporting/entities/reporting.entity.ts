/** Row shapes read from the reporting views (FEAT-09). All `_minor` values are tiyin,
 * returned as strings (`::text`) so bigint never loses precision. */

export interface DashboardKpisRow {
  open_issues: number;
  issues_past_due: number;
  purchases_paused: number;
  total_paused_working_days: number;
  issues_solved_this_month: number;
  avg_answer_working_days: number;
}

/** One quarter of the current plan year, by item state (Part B §1a / §5c). Cancelled items and
 * unapproved positions are left out. */
export interface PlanByQuarterRow {
  year: number;
  quarter: number;
  /** Whether the quarter has ended, is running now, or is still ahead (company time). */
  timing: 'past' | 'current' | 'future';
  positions: number;
  purchases: number;
  completed: number;
  in_progress: number;
  not_started: number;
  /** Quarter ended, no purchase, no BD decision yet. */
  overdue: number;
}

export interface PurchasesByStageRow {
  stage_no: number;
  count: number;
  overdue: number;
}

export interface DepartmentSpendRow {
  department_id: string;
  slug: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  planned_amount_minor: string;
  cap_amount_minor: string | null;
  budget_code: string | null;
  committed_amount_minor: string;
  spent_amount_minor: string;
}

export interface PurchaseOverviewRow {
  id: string;
  number: string;
  department_id: string;
  method: string;
  status: string;
  current_stage_no: number;
  overall_due_on: string | null;
  overdue: boolean;
  department_name_uz: string | null;
}

export interface ReportExportRow {
  id: string;
  report_code: string;
  filters: Record<string, unknown>;
  file_id: string;
  created_at: Date;
}
