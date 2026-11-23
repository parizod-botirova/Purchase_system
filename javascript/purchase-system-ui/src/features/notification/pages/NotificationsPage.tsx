import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import { Pagination } from '@/shared/components/widgets/Pagination'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { notificationRoute } from '../libs/renderNotification'
import {
  useMarkRead,
  useNotifications,
  useReadAll,
} from '../queries/notification.queries'
import { NotificationItem } from '../components/NotificationItem'

export function NotificationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [unread, setUnread] = useState(false)
  const [page, setPage] = useState(1)
  const q = useNotifications({ page, limit: 20, unread })
  const items = q.data?.data ?? []
  const markRead = useMarkRead()
  const readAll = useReadAll()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('notification.title')}</h1>
        <Button variant="outline" size="sm" onClick={() => readAll.mutate()}>
          {t('notification.mark_all_read')}
        </Button>
      </div>

      <div className="flex gap-1">
        <Button
          variant={unread ? 'ghost' : 'secondary'}
          size="sm"
          onClick={() => {
            setUnread(false)
            setPage(1)
          }}
        >
          {t('notification.all')}
        </Button>
        <Button
          variant={unread ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => {
            setUnread(true)
            setPage(1)
          }}
        >
          {t('notification.unread')}
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card">
        {q.isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : q.isError ? (
          <p className="px-4 py-10 text-center text-sm text-destructive">
            {t('errors.generic')}
          </p>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {t('notification.empty')}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((n) => (
              <li key={n.id}>
                <NotificationItem
                  n={n}
                  onClick={() => {
                    if (!n.is_read) markRead.mutate(n.id)
                    const route = notificationRoute(n)
                    if (route) navigate(route)
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Pagination
        page={page}
        totalPages={q.data?.meta?.total_pages ?? 1}
        onPage={setPage}
      />
    </div>
  )
}
