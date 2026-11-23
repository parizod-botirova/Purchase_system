import { Bell, FileSignature, Lock, Monitor, Settings, User, type LucideIcon } from 'lucide-react'

export interface AccountNavItem {
  key: string
  labelKey: string
  path: string
  icon: LucideIcon
}

/** Account sub-navigation (the card beside the account pages, the mobile chip row, and the
 * sidebar footer account menu). */
export const ACCOUNT_NAV: AccountNavItem[] = [
  { key: 'profile', labelKey: 'account.nav.profile', path: '/account/profile', icon: User },
  { key: 'security', labelKey: 'account.nav.security', path: '/account/security', icon: Lock },
  { key: 'sessions', labelKey: 'account.nav.sessions', path: '/account/sessions', icon: Monitor },
  {
    key: 'notifications',
    labelKey: 'account.nav.notifications',
    path: '/account/notifications',
    icon: Bell,
  },
  {
    key: 'signature',
    labelKey: 'account.nav.signature',
    path: '/account/signature',
    icon: FileSignature,
  },
  { key: 'settings', labelKey: 'account.nav.settings', path: '/account/settings', icon: Settings },
]
