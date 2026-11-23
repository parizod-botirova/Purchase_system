/** Integer tiyin amounts arrive as strings (bigint on the wire). */
export interface DepartmentBudget {
  department_id: string
  slug: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
  year: number
  allocated_amount_minor: string | number
  cap_amount_minor: string | number | null
  budget_code: string | null
  over_cap: boolean
}

export interface BudgetBreakdownItem {
  id: string
  number: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
  estimated_amount_minor: string | number
}

export interface DepartmentBudgetDetail extends DepartmentBudget {
  positions: BudgetBreakdownItem[]
}
