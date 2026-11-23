export type PurchaseStatus = 'active' | 'returned' | 'stopped' | 'completed';
export type PurchaseMethod = 'e_shop' | 'auction';
export type StageStatus = 'pending' | 'current' | 'done';
export type ExchangeKind = 'deposit' | 'payment' | 'commission' | 'refund';
export type ReportStatus = 'fully_closed' | 'has_defects' | 'not_closed';
export type DayKind = 'working_days' | 'calendar_days';

export interface PurchaseRow {
  id: string;
  number: string;
  plan_item_id: string;
  department_id: string;
  method: PurchaseMethod;
  status: PurchaseStatus;
  current_stage_no: number;
  trade_attempt: number;
  version: number;
  overall_due_on: string | null;
  started_by: string | null;
  started_at: string;
  created_at: string;
  updated_at: string;
}

export interface StageDefinitionRow {
  stage_no: number;
  code: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  day_kind: DayKind;
}

export interface CheckpointDefinitionRow {
  code: string;
  stage_no: number;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  sort_order: number;
}

export interface PurchaseStageRow {
  stage_no: number;
  status: StageStatus;
  due_on: string | null;
  started_at: string | null;
  done_at: string | null;
}

export interface CheckpointRow {
  checkpoint_code: string;
  trade_attempt: number;
  marked_by: string | null;
  marked_at: string;
}
