import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { AccountSubnav } from './AccountSubnav'

/** Shared account chrome: one heading + the sub-navigation beside the stacked content cards. */
export function AccountLayout() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col">
      <div className="space-y-1 pb-5">
        <h1 className="text-[28px] font-semibold leading-9 text-primary">{t('account.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('account.subtitle')}</p>
      </div>
      <div className="flex w-full flex-col gap-4 lg:flex-row lg:items-start">
        <AccountSubnav />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
