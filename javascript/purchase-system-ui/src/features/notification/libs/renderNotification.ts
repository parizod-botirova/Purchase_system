import type { TFunction } from 'i18next'
import type { AppNotification } from '../types/notification.types'

/** The 6 server notification kinds (FEAT-04 / Part B §5b). One i18n template per kind holds
 * the uz/ru/en text; `params` is interpolated. A locale switch re-renders old rows. */
const KINDS = new Set([
  'step_assigned',
  'purchase_returned',
  'issue_raised',
  'issue_answered',
  'deadline_soon',
  'deadline_passed',
])

/** Localized message for a notification, from `kind` + `params` (no server-rendered text). */
export function renderNotification(n: AppNotification, t: TFunction): string {
  const key = KINDS.has(n.kind)
    ? `notification.kinds.${n.kind}`
    : 'notification.kinds.fallback'
  const num = n.params?.number
  return t(key, { ...n.params, number: num == null ? '' : String(num) })
}

/** Route for a notification's entity, or null when the target route does not exist yet.
 * Purchase/issue routes arrive with FEAT-07/08; until then items are non-clickable. */
export function notificationRoute(n: AppNotification): string | null {
  if (!n.entity_type || !n.entity_id) return null
  return null
}
