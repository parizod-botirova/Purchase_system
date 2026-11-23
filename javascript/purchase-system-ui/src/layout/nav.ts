import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  ClipboardList,
  LayoutDashboard,
  ScrollText,
  Settings,
  Shield,
  UserCog,
  Users,
  Wallet,
  Workflow,
} from '@/shared/components/widgets/Icons'

export interface NavItem {
  key: string
  labelKey: string
  path: string
  icon: LucideIcon
  /** Permission slug(s) needed to see the entry; an array is any-of. Omit for everyone. */
  permission?: string | string[]
}

export interface NavGroup {
  key: string
  captionKey: string
  items: NavItem[]
}

/** Single source for the sidebar nav and the header breadcrumb. Order = render order. */
export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'main',
    captionKey: 'nav.g_main',
    items: [
      {
        key: 'dashboard',
        labelKey: 'nav.dashboard',
        path: '/',
        icon: LayoutDashboard,
        permission: 'dashboard:read',
      },
      {
        key: 'planning',
        labelKey: 'nav.planning',
        path: '/planning',
        icon: ClipboardList,
        permission: ['plan:read', 'plan:read:own_department'],
      },
      {
        key: 'procurement',
        labelKey: 'nav.procurement',
        path: '/procurement',
        icon: Workflow,
        permission: ['purchases:read', 'purchases:read:own_department'],
      },
      {
        key: 'issues',
        labelKey: 'nav.issues',
        path: '/issues',
        icon: AlertTriangle,
        permission: ['issues:read', 'issues:read:own'],
      },
    ],
  },
  {
    key: 'finance',
    captionKey: 'nav.g_finance',
    items: [
      {
        key: 'reports',
        labelKey: 'nav.dept_charts',
        path: '/reports',
        icon: BarChart3,
        permission: 'reports:read',
      },
      // Economist's tool for caps and budget codes (process doc: the economist creates the budget ID).
      {
        key: 'budgets',
        labelKey: 'nav.budget',
        path: '/budgets',
        icon: Wallet,
        permission: 'budgets:update',
      },
    ],
  },
  {
    key: 'admin',
    captionKey: 'nav.g_admin',
    items: [
      {
        key: 'audit',
        labelKey: 'nav.audit',
        path: '/audit',
        icon: ScrollText,
        permission: 'audit_logs:read',
      },
      {
        key: 'organization',
        labelKey: 'nav.organization',
        path: '/organization',
        icon: Settings,
        permission: 'organization:update',
      },
      {
        key: 'departments',
        labelKey: 'nav.departments',
        path: '/departments',
        icon: Building2,
        permission: 'departments:create',
      },
      {
        key: 'position-types',
        labelKey: 'nav.position_types',
        path: '/position-types',
        icon: Briefcase,
        permission: 'positions:create',
      },
      {
        key: 'calendar',
        labelKey: 'nav.calendar',
        path: '/calendar',
        icon: Calendar,
        permission: 'calendar:update',
      },
      {
        key: 'users',
        labelKey: 'nav.users',
        path: '/users',
        icon: Users,
        permission: 'users:read',
      },
      {
        key: 'roles',
        labelKey: 'nav.roles',
        path: '/roles',
        icon: Shield,
        permission: 'roles:read',
      },
      {
        key: 'delegations',
        labelKey: 'nav.delegations',
        path: '/delegations',
        icon: UserCog,
        permission: 'delegations:create',
      },
    ],
  },
]

/** Distinct permission slugs referenced by the nav — evaluated once, in order, by the sidebar. */
export const NAV_SLUGS: string[] = [
  ...new Set(
    NAV_GROUPS.flatMap((g) => g.items).flatMap((i) =>
      i.permission ? (Array.isArray(i.permission) ? i.permission : [i.permission]) : [],
    ),
  ),
]

/** `true` when pathname is `path` itself or nested beneath it (`/` matches only itself). */
function matchesPath(pathname: string, path: string): boolean {
  if (path === '/') return pathname === '/' || pathname === ''
  return pathname === path || pathname.startsWith(`${path}/`)
}

/** The active group + item for a pathname: the deepest matching path wins. */
export function findActive(pathname: string): { group: NavGroup; item: NavItem } | null {
  let best: { group: NavGroup; item: NavItem } | null = null
  let bestLen = -1
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (!matchesPath(pathname, item.path)) continue
      if (item.path.length <= bestLen) continue
      best = { group, item }
      bestLen = item.path.length
    }
  }
  return best
}
