import type { TFunction } from 'i18next'
import type { AppNotification } from '../types/notification.types'

/** The server notification kinds (FEAT-04 / Part B §5b, plus the §1a plan decisions). One i18n template per kind holds
 * the uz/ru/en text; `params` is interpolated. A locale switch re-renders old rows. */
const KINDS = new Set([
  'step_assigned',
  'purchase_returned',
  'issue_raised',
  'issue_answered',
  'deadline_soon',
  'deadline_passed',
  'plan_decision_proposed',
  'plan_decision_made',
  'plan_items_overdue',
])

/** Localized message for a notification, from `kind` + `params` (no server-rendered text). */
export function renderNotification(n: AppNotification, t: TFunction): string {
  let key = KINDS.has(n.kind) ? `notification.kinds.${n.kind}` : 'notification.kinds.fallback'
  // BD's answer reads differently when approved or rejected.
  if (n.kind === 'plan_decision_made')
    key = `notification.kinds.plan_decision_${n.params?.outcome === 'rejected' ? 'rejected' : 'approved'}`
  const num = n.params?.number
  return t(key, { ...n.params, number: num == null ? '' : String(num) })
}

/** Route for a notification's entity, or null when the target route does not exist yet.
 * Purchase/issue routes arrive with FEAT-07/08; until then items are non-clickable. */
export function notificationRoute(n: AppNotification): string | null {
  // Overdue plan items and their decisions live in Reja grafigi → "Kechikkan" tab.
  if (n.kind === 'plan_items_overdue' || n.entity_type === 'plan_position')
    return '/planning?overdue=true'
  if (!n.entity_type || !n.entity_id) return null
  return null
}
