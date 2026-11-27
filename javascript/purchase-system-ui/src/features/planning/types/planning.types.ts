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
  status?: 'open' | 'cancelled'
  late_allowed?: boolean
  /** Quarter ended, no purchase, waiting for the General Director's decision (Part B §1a). */
  overdue?: boolean
  pending_decision_id?: string | null
  pending_decision_kind?: PlanDecisionKind | null
  pending_decision_target_quarter?: number | null
}

export type PlanDecisionKind = 'continue' | 'move' | 'cancel'
export type PlanDecisionStatus = 'proposed' | 'approved' | 'rejected'

/** XT's proposal and BD's decision on an overdue plan item. */
export interface PlanItemDecision {
  id: string
  plan_item_id: string
  kind: PlanDecisionKind
  from_quarter: number
  target_quarter: number | null
  amount_minor: string
  status: PlanDecisionStatus
  proposal_comment: string
  proposed_at: string
  proposed_by_number: string | null
  decision_comment: string | null
  decided_at: string | null
  decided_by_number: string | null
  item_number: string
  plan_position_id: string
  position_number: string
  position_name_uz: string
  department_name_uz: string | null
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
  /** "60 dona" — free text (Figma "Miqdori") */
  quantity?: string | null
  /** integer tiyin (string on the wire) */
  estimated_amount_minor: string | number
  status: PlanPositionStatus
  added_after_approval: boolean
  items?: PlanItem[]
  created_at?: string
  quarters?: number[] | null
  linked_purchases?: number
  linked_purchase_number?: string | null
  /** Items whose quarter ended without a purchase and without a decision. */
  overdue_items?: number
  /** Proposals waiting for the General Director. */
  pending_decisions?: number
  decisions?: PlanItemDecision[]
}
