import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { useAuth } from '@/features/identity/hooks/useAuth'
import { cn } from '@/shared/libs/utils'
import { ACCOUNT_NAV } from '../account-nav'

const ROW =
  'flex h-[42px] shrink-0 items-center rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition-colors'

/** Account sub-navigation: a sticky card beside the content from `lg`, a scrollable chip row below. */
export function AccountSubnav() {
  const { t } = useTranslation()
  const { signOut } = useAuth()

  const aside = ({ isActive }: { isActive: boolean }) =>
    cn(
      ROW,
      'w-full',
      isActive
        ? 'bg-background font-semibold text-primary shadow-sm'
        : 'text-muted-foreground hover:bg-background/60 hover:text-foreground',
    )

  const chip = ({ isActive }: { isActive: boolean }) =>
    cn(
      ROW,
      'border',
      isActive
        ? 'border-transparent bg-primary/10 text-primary'
        : 'border-border bg-background text-muted-foreground hover:text-foreground',
    )

  return (
    <>
      <nav
        aria-label={t('account.title')}
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ACCOUNT_NAV.map((i) => (
          <NavLink key={i.key} to={i.path} className={chip}>
            {t(i.labelKey)}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => void signOut()}
          className={cn(ROW, 'gap-2 border border-destructive/30 text-destructive')}
        >
          <LogOut className="size-4 shrink-0" />
          {t('common.sign_out')}
        </button>
      </nav>

      <aside className="hidden w-[220px] shrink-0 lg:block">
        <nav
          aria-label={t('account.title')}
          className="sticky top-4 flex flex-col gap-1 rounded-xl border border-border bg-muted p-1.5"
        >
          {ACCOUNT_NAV.map((i) => (
            <NavLink key={i.key} to={i.path} className={aside}>
              {t(i.labelKey)}
            </NavLink>
          ))}
          <span aria-hidden className="my-1 h-px bg-border" />
          <button
            type="button"
            onClick={() => void signOut()}
            className={cn(ROW, 'w-full gap-2.5 text-destructive hover:bg-destructive/10')}
          >
            <LogOut className="size-4 shrink-0" />
            {t('common.sign_out')}
          </button>
        </nav>
      </aside>
    </>
  )
}
