/** One quarter of the current plan year by item state (Part B §1a). */
export interface PlanByQuarter {
  year: number
  quarter: number
  timing: 'past' | 'current' | 'future'
  positions: number
  purchases: number
  completed: number
  in_progress: number
  not_started: number
  /** Quarter ended, no purchase, waiting for the General Director's decision. */
  overdue: number
}

export interface PurchasesByStage {
  stage_no: number
  count: number
  overdue: number
}

export interface Dashboard {
  open_issues: number
  issues_past_answer_deadline: number
  paused: { purchases: number; total_working_days: number }
  issues_solved_this_month: number
  avg_answer_working_days: number
  plan_by_quarter: PlanByQuarter[]
  purchases_by_stage: PurchasesByStage[]
}

export interface DepartmentSpend {
  department_id: string
  slug: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
  planned_amount_minor: string
  cap_amount_minor: string | null
  budget_code: string | null
  committed_amount_minor: string
  spent_amount_minor: string
}

export interface ReportExport {
  id: string
  report_code: string
  filters: Record<string, unknown>
  file_id: string
  created_at: string
}

export interface ExportResult {
  file_id: string
  report_code?: string
}
