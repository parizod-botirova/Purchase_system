export type PurchaseStatus = 'active' | 'returned' | 'stopped' | 'completed'
export type PurchaseMethod = 'e_shop' | 'auction'
export type StageStatus = 'pending' | 'current' | 'done'

/** Row in the purchases list. */
export interface PurchaseListItem {
  id: string
  number: string
  status: PurchaseStatus
  method: PurchaseMethod
  current_stage_no: number
  department_id: string
  department_name_uz?: string | null
  subject_uz?: string | null
  overall_due_on?: string | null
  overdue?: boolean
  version: number
  started_at?: string | null
  plan_item_number?: string | null
  quarter?: number | null
  planned_amount_minor?: string | number | null
  added_after_approval?: boolean | null
  reference_price_minor?: string | number | null
  budget_code?: string | null
  max_price_minor?: string | number | null
  approved_at?: string | null
  contract_price_minor?: string | number | null
  resolution_date?: string | null
  delivery_due_date?: string | null
  goods_compliant?: boolean | null
  goods_returned?: boolean | null
  deposit_minor?: string | number | null
  commission_minor?: string | number | null
  refund_minor?: string | number | null
  checkpoint_codes?: string[]
  open_issues?: number
}

export interface PurchaseStats {
  total: number
  active: number
  completed: number
  overdue: number
}

export type PurchaseSort = 'number' | 'overall_due_on' | 'created_at' | 'status'

export interface PurchaseStage {
  stage_no: number
  status: StageStatus
  due_on?: string | null
}

export interface PurchaseCheckpoint {
  checkpoint_code: string
  trade_attempt: number
  marked_by?: string | null
  marked_at?: string | null
  revoked_at?: string | null
}

export interface PurchaseAllocation {
  reference_price_minor?: number | null
  budget_code?: string | null
  max_price_minor?: number | null
  financing?: string | null
  approved?: boolean | null
  approved_at?: string | null
  over_budget_comment?: string | null
}

export interface PurchaseContract {
  contract_price_minor?: number | null
  resolution_date?: string | null
  payment_term_days?: number | null
  contract_file_id?: string | null
}

export interface ExchangeTransaction {
  id: string
  kind: 'deposit' | 'payment' | 'commission' | 'refund'
  amount_minor: number
  trade_attempt: number
  created_at?: string
}

export interface PurchaseDelivery {
  delivery_due_date?: string | null
  goods_compliant?: boolean | null
  goods_comment?: string | null
}

export interface PurchaseClosure {
  report_status?: 'fully_closed' | 'has_defects' | 'not_closed' | null
  commission_minor?: number | null
  refund_minor?: number | null
}

export interface PurchaseComment {
  id: string
  body: string
  stage_no?: number | null
  author_number?: string | null
  author_name?: string | null
  author_role_code?: string | null
  issue_id?: string | null
  created_at?: string
}

export interface PurchaseDocument {
  id: string
  document_kind: string
  file_id: string
  file_name?: string | null
  created_at?: string
}

/** Full purchase detail (GET /purchases/:number). */
export interface PurchaseDetail extends PurchaseListItem {
  trade_attempt: number
  plan_item_id: string
  plan_item_number?: string | null
  plan_position_number?: string | null
  added_after_approval?: boolean | null
  quarter?: number | null
  planned_amount_minor?: number | string | null
  started_at?: string | null
  status_reason?: string | null
  stages: PurchaseStage[]
  checkpoints: PurchaseCheckpoint[]
  allocation: PurchaseAllocation | null
  contract: PurchaseContract | null
  exchange: ExchangeTransaction[]
  delivery: PurchaseDelivery | null
  closure: PurchaseClosure | null
  comments: PurchaseComment[]
  documents: PurchaseDocument[]
}

export interface StageDefinition {
  stage_no: number
  code?: string
  name_uz: string
  name_ru?: string | null
  name_en?: string | null
  day_kind?: string
}
