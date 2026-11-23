import i18n from '@/shared/i18n'
import { ApiError } from './api'

/** Maps an ApiError's `error.code` to a localized message (`api_errors.<CODE>`),
 * falling back to the server message, then a generic one. */
export function apiMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const key = `api_errors.${err.code}`
    const msg = i18n.t(key)
    if (msg !== key) return msg
    return err.message || i18n.t('errors.generic')
  }
  if (err instanceof Error && err.message) return err.message
  return i18n.t('errors.generic')
}
