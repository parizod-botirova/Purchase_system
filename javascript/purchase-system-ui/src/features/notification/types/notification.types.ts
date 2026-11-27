/** Snake_case mirror of the FEAT-04 notification API rows. Text is never stored on the
 * server — the UI renders it from `kind` + `params`. */
export interface AppNotification {
  id: string
  kind: string
  entity_type: string | null
  entity_id: string | null
  params: Record<string, string | number>
  is_read: boolean
  read_at: string | null
  created_at: string
}

export interface UnreadCount {
  count: number
}

export type NotificationKind =
  | 'step_assigned'
  | 'purchase_returned'
  | 'issue_raised'
  | 'issue_answered'
  | 'deadline_soon'
  | 'deadline_passed'
  | 'plan_decision_proposed'
  | 'plan_decision_made'
  | 'plan_items_overdue'

/** One row of the self-service notification preferences. */
export interface NotificationPreference {
  kind: NotificationKind
  in_app: boolean
}
