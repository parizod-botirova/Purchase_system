import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from '@/features/notification/queries/notification.queries'
import type { NotificationKind } from '@/features/notification/types/notification.types'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { cn } from '@/shared/libs/utils'

function Switch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean
  disabled?: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60',
        checked ? 'bg-primary' : 'bg-input',
      )}
    >
      <span
        className={cn(
          'inline-block size-5 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  )
}

/** `/account/notifications` — per-kind in-app notification toggles. */
export function AccountNotificationsPage() {
  const { t } = useTranslation()
  const prefs = useNotificationPreferences()
  const update = useUpdateNotificationPreferences()
  const list = prefs.data?.data ?? []

  function toggle(kind: NotificationKind, next: boolean) {
    const updated = list.map((p) => (p.kind === kind ? { ...p, in_app: next } : p))
    update.mutate(updated, {
      onSuccess: () => toast.success(t('account.notif_saved')),
      onError: () => toast.error(t('common.error', { defaultValue: 'Error' })),
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.notif_title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('account.notif_desc')}</p>
      </CardHeader>
      <CardContent>
        {prefs.isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {list.map((p) => (
              <li key={p.kind} className="flex items-center justify-between gap-4 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{t(`account.n_${p.kind}`)}</p>
                  <p className="text-xs text-muted-foreground">{t(`account.nd_${p.kind}`)}</p>
                </div>
                <Switch
                  checked={p.in_app}
                  disabled={update.isPending}
                  label={t(`account.n_${p.kind}`)}
                  onChange={() => toggle(p.kind, !p.in_app)}
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
