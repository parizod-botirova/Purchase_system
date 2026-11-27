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
  quantity: string | null;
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

export type PlanItemStatus = 'open' | 'cancelled';

export interface PlanItemRow {
  id: string;
  number: string;
  plan_position_id: string;
  quarter: number;
  planned_amount_minor: string;
  status?: PlanItemStatus;
  late_allowed?: boolean;
  /** Derived: the quarter ended without a purchase and BD has not decided yet (Part B §1a). */
  overdue?: boolean;
}

export type PlanDecisionKind = 'continue' | 'move' | 'cancel';
export type PlanDecisionStatus = 'proposed' | 'approved' | 'rejected';

/** A proposal (XT) and decision (BD) about an overdue plan item. */
export interface PlanItemDecisionRow {
  id: string;
  plan_item_id: string;
  kind: PlanDecisionKind;
  from_quarter: number;
  target_quarter: number | null;
  amount_minor: string;
  status: PlanDecisionStatus;
  proposal_comment: string;
  proposed_by: string;
  proposed_at: Date;
  decision_comment: string | null;
  decided_by: string | null;
  decided_at: Date | null;
}
