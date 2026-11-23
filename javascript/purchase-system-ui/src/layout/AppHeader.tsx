import { ChevronRight, LogOut, PanelLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { useAuth } from '@/features/identity/hooks/useAuth'
import { NotificationBell } from '@/features/notification/components/NotificationBell'
import { LanguageSwitch } from '@/shared/components/widgets/LanguageSwitch'
import { ThemeToggle } from '@/shared/components/widgets/ThemeToggle'
import { findActive } from './nav'
import { useSidebar } from './sidebar-context'

/** Top bar: sidebar toggle + breadcrumb on the left, global controls on the right. */
export function AppHeader() {
  const { t } = useTranslation()
  const { signOut } = useAuth()
  const { toggle } = useSidebar()
  const { pathname } = useLocation()
  const active = findActive(pathname)

  return (
    <header className="border-border bg-background flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <button
        type="button"
        onClick={toggle}
        aria-label={t('a11y.toggle_sidebar', { defaultValue: 'Toggle sidebar' })}
        className="text-foreground hover:bg-accent flex size-9 shrink-0 items-center justify-center rounded-md transition-colors"
      >
        <PanelLeft className="size-5" />
      </button>
      <span className="bg-border mx-1 hidden h-5 w-px sm:block" />
      {active && (
        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex"
        >
          <span className="text-muted-foreground truncate">{t(active.group.captionKey)}</span>
          <ChevronRight className="text-muted-foreground/60 size-4 shrink-0" aria-hidden="true" />
          <span className="text-foreground truncate font-medium">{t(active.item.labelKey)}</span>
        </nav>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <NotificationBell />
        <ThemeToggle />
        <LanguageSwitch />
        <span className="bg-border mx-1.5 h-6 w-px" />
        <button
          type="button"
          onClick={() => void signOut()}
          aria-label={t('common.sign_out')}
          title={t('common.sign_out')}
          className="text-destructive hover:bg-accent flex size-9 items-center justify-center rounded-md transition-colors"
        >
          <LogOut className="size-5" />
        </button>
      </div>
    </header>
  )
}
