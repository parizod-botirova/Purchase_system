/** The six MVP notification kinds (AGENTS.md Part B §5b). Stored as a stable `kind` +
 * `params`; the UI renders uz/ru/en, so no text is stored. */
export type NotificationKind =
  | 'step_assigned'
  | 'purchase_returned'
  | 'issue_raised'
  | 'issue_answered'
  | 'deadline_soon'
  | 'deadline_passed'
  | 'plan_decision_proposed'
  | 'plan_decision_made'
  | 'plan_items_overdue';

/** A `notifications` row as returned to the recipient. */
export interface NotificationRow {
  id: string;
  kind: NotificationKind;
  entity_type: string | null;
  entity_id: string | null;
  params: Record<string, unknown>;
  is_read: boolean;
  read_at: Date | null;
  created_at: Date;
}
