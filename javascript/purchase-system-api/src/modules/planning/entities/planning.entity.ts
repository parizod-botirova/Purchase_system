export interface UnitRow {
  id: string;
  code: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  mxik: string | null;
  is_active: boolean;
}

export type PlanYearStatus = 'collecting' | 'approved' | 'closed';

export interface PlanYearRow {
  id: string;
  year: number;
  status: PlanYearStatus;
  approved_by: string | null;
  approved_at: Date | null;
  closed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface PlanYearWithTotals extends PlanYearRow {
  position_count: number;
  approved_amount_minor: string;
}

export type PlanPositionStatus = 'draft' | 'approved' | 'cancelled';

export interface PlanPositionRow {
  id: string;
  number: string;
  plan_year_id: string;
  department_id: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  estimated_amount_minor: string;
  status: PlanPositionStatus;
  added_after_approval: boolean;
  cancel_reason: string | null;
  created_by: string | null;
  approved_by: string | null;
  approved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface PlanItemRow {
  id: string;
  number: string;
  plan_position_id: string;
  quarter: number;
  planned_amount_minor: string;
}
