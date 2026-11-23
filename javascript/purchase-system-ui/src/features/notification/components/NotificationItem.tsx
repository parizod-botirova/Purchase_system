import { useTranslation } from 'react-i18next'
import { timeAgo } from '@/shared/libs/format'
import { cn } from '@/shared/libs/utils'
import { renderNotification } from '../libs/renderNotification'
import type { AppNotification } from '../types/notification.types'

export function NotificationItem({
  n,
  onClick,
}: {
  n: AppNotification
  onClick?: () => void
}) {
  const { t, i18n } = useTranslation()
  const body = (
    <div className="flex items-start gap-2">
      <span
        className={cn(
          'mt-1.5 size-2 shrink-0 rounded-full',
          !n.is_read && 'bg-primary',
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm', !n.is_read && 'font-medium')}>
          {renderNotification(n, t)}
        </p>
        <p className="text-xs text-muted-foreground">
          {timeAgo(n.created_at, i18n.language)}
        </p>
      </div>
    </div>
  )
  if (!onClick) return <div className="px-3 py-2">{body}</div>
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full rounded-md px-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
    >
      {body}
    </button>
  )
}
