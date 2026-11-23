export interface Unit {
  id: string
  code: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
}

export type PlanYearStatus = 'collecting' | 'approved' | 'closed'

export interface PlanYear {
  id: string
  year: number
  status: PlanYearStatus
  created_at?: string
}

export type PlanPositionStatus = 'draft' | 'approved' | 'cancelled'

export interface PlanStats {
  total: number
  approved: number
  draft: number
  cancelled: number
}

export type PlanSort = 'number' | 'status'

export interface PlanItem {
  id?: string
  number?: string
  quarter: number
  /** integer tiyin; the API returns bigint as a string */
  planned_amount_minor: string | number
  purchase_number?: string | null
  purchase_status?: string | null
}

export interface PlanPosition {
  id: string
  number: string
  plan_year_id: string
  department_id: string
  department_name_uz?: string | null
  name_uz: string
  name_ru: string | null
  name_en: string | null
  /** integer tiyin (string on the wire) */
  estimated_amount_minor: string | number
  status: PlanPositionStatus
  added_after_approval: boolean
  items?: PlanItem[]
  created_at?: string
  quarters?: number[] | null
  linked_purchases?: number
  linked_purchase_number?: string | null
}
