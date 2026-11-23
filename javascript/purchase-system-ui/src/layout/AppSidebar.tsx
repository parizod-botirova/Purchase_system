import { ChevronsUpDown, LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, useNavigate } from 'react-router'
import { ACCOUNT_NAV } from '@/features/account/account-nav'
import { useAuth } from '@/features/identity/hooks/useAuth'
import { Menu, MenuItem } from '@/shared/components/widgets/Menu'
import { UniconLogo } from '@/shared/components/widgets/UniconLogo'
import { cn } from '@/shared/libs/utils'
import { NAV_GROUPS, type NavItem } from './nav'
import { useSidebar } from './sidebar-context'

function NavRow({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { t } = useTranslation()
  const label = t(item.labelKey)
  const Icon = item.icon
  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'text-foreground hover:bg-background/60 flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors',
          collapsed && 'justify-center px-0',
          isActive && 'bg-primary/10 text-primary hover:bg-primary/10',
        )
      }
    >
      <Icon className="text-primary size-5 shrink-0" aria-hidden="true" />
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  )
}

export function AppSidebar() {
  const { t } = useTranslation()
  const { me, permissions, signOut } = useAuth()
  const navigate = useNavigate()
  const { collapsed } = useSidebar()

  const granted = new Set(permissions)
  const canSee = (p?: string | string[]) =>
    !p ? true : Array.isArray(p) ? p.some((s) => granted.has(s)) : granted.has(p)

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => canSee(i.permission)),
  })).filter((g) => g.items.length > 0)

  const number = me?.user.number ?? ''
  const roleName = me?.roles?.[0]?.name_uz ?? ''
  const initials = me?.profile
    ? `${me.profile.first_name[0] ?? ''}${me.profile.last_name[0] ?? ''}`.toUpperCase()
    : number.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        'border-border bg-muted hidden shrink-0 flex-col border-r transition-[width] duration-200 md:flex',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      {/* Brand + role */}
      <div className="flex h-14 shrink-0 items-center px-3">
        <NavLink to="/" className="flex min-w-0 items-center" aria-label={t('common.app_name')}>
          {collapsed ? (
            <UniconLogo markOnly className="mx-auto text-2xl" />
          ) : (
            <span className="flex min-w-0 flex-col leading-none">
              <UniconLogo className="text-[15px]" />
              {roleName && (
                <span className="text-primary/75 truncate pt-1 pl-[1.6rem] text-[10px] font-semibold tracking-[0.12em] uppercase">
                  {roleName}
                </span>
              )}
            </span>
          )}
        </NavLink>
      </div>

      <div className="bg-border mx-3 h-px" />

      <nav className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto py-2">
        {groups.map((g) => (
          <div key={g.key} className="px-3 py-1">
            {!collapsed && (
              <p className="text-foreground/45 px-2 pt-2 pb-1 text-[11px] font-medium tracking-wider uppercase">
                {t(g.captionKey)}
              </p>
            )}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((item) => (
                <li key={item.key}>
                  <NavRow item={item} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="bg-border mx-3 h-px" />

      {/* Account */}
      <div className="shrink-0 p-2">
        <Menu
          side="top"
          align="start"
          triggerClassName="w-full"
          matchTriggerWidth={!collapsed}
          label={t('nav.profile')}
          trigger={
            <span
              className={cn(
                'hover:bg-background/60 flex w-full items-center gap-2.5 rounded-md p-1.5',
                collapsed && 'justify-center p-1',
              )}
            >
              <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold">
                {initials}
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="text-foreground block truncate text-[13px] font-semibold">
                      {number}
                    </span>
                    <span className="text-foreground/70 block truncate text-xs">{roleName}</span>
                  </span>
                  <ChevronsUpDown
                    className="text-foreground/50 size-4 shrink-0"
                    aria-hidden="true"
                  />
                </>
              )}
            </span>
          }
        >
          {(close) => (
            <>
              {ACCOUNT_NAV.map((item) => {
                const Icon = item.icon
                return (
                  <MenuItem
                    key={item.key}
                    onSelect={() => {
                      navigate(item.path)
                      close()
                    }}
                  >
                    <Icon className="text-muted-foreground size-4" /> {t(item.labelKey)}
                  </MenuItem>
                )
              })}
              <div className="bg-border my-1 h-px" />
              <MenuItem
                onSelect={() => {
                  void signOut()
                  close()
                }}
              >
                <LogOut className="text-destructive size-4" />
                <span className="text-destructive">{t('common.sign_out')}</span>
              </MenuItem>
            </>
          )}
        </Menu>
      </div>
    </aside>
  )
}
