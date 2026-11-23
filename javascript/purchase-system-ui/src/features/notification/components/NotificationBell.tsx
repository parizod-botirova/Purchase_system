import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import { Bell, Check } from '@/shared/components/widgets/Icons'
import { Menu } from '@/shared/components/widgets/Menu'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { notificationRoute } from '../libs/renderNotification'
import {
  useMarkRead,
  useNotifications,
  useReadAll,
  useUnreadCount,
} from '../queries/notification.queries'
import { NotificationItem } from './NotificationItem'

export function NotificationBell() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const unread = useUnreadCount()
  const count = unread.data?.data.count ?? 0
  const recent = useNotifications({ page: 1, limit: 8 })
  const items = recent.data?.data ?? []
  const markRead = useMarkRead()
  const readAll = useReadAll()

  return (
    <Menu
      label={t('notification.title')}
      trigger={
        <span className="relative flex size-10 items-center justify-center rounded-md hover:bg-accent">
          <Bell className="size-5" />
          {count > 0 && (
            <span
              aria-live="polite"
              className="absolute right-0.5 top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground"
            >
              {count > 99 ? '99+' : count}
            </span>
          )}
        </span>
      }
    >
      {(close) => (
        <div className="w-80">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-sm font-semibold">{t('notification.title')}</span>
            {count > 0 && (
              <button
                type="button"
                onClick={() => readAll.mutate()}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Check className="size-3" /> {t('notification.mark_all_read')}
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto py-1">
            {recent.isLoading ? (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            ) : recent.isError ? (
              <p className="px-3 py-6 text-center text-sm text-destructive">
                {t('errors.generic')}
              </p>
            ) : items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {t('notification.empty')}
              </p>
            ) : (
              items.map((n) => (
                <NotificationItem
                  key={n.id}
                  n={n}
                  onClick={() => {
                    if (!n.is_read) markRead.mutate(n.id)
                    const route = notificationRoute(n)
                    if (route) navigate(route)
                    close()
                  }}
                />
              ))
            )}
          </div>
          <div className="border-t border-border p-1">
            <Button
              variant="ghost"
              className="w-full justify-center text-sm"
              onClick={() => {
                navigate('/notifications')
                close()
              }}
            >
              {t('notification.see_all')}
            </Button>
          </div>
        </div>
      )}
    </Menu>
  )
}
