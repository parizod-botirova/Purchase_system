import { Laptop } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  useRevokeOtherSessions,
  useRevokeSession,
  useSessions,
} from '@/features/identity/queries/auth.queries'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'

/** `/account/sessions` — the signed-in user's active sessions, with per-session + bulk revoke. */
export function AccountSessionsPage() {
  const { t } = useTranslation()
  const sessions = useSessions()
  const revoke = useRevokeSession()
  const revokeOthers = useRevokeOtherSessions()

  const list = sessions.data ?? []
  const otherCount = list.filter((s) => !s.current).length

  const fmt = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat('ru-RU', {
          timeZone: 'Asia/Tashkent',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(iso))
      : t('account.not_set')

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>{t('account.sess_title')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('account.sess_desc')}</p>
        </div>
        {otherCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={revokeOthers.isPending}
            onClick={() =>
              revokeOthers.mutate(undefined, {
                onSuccess: () => toast.success(t('account.s_others_revoked')),
                onError: (e) => toast.error(apiMessage(e)),
              })
            }
          >
            {t('account.s_revoke_others')}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {sessions.isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : list.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t('account.s_empty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {list.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
                    <Laptop className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {s.user_agent || t('account.s_unknown')}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {s.ip ? `${s.ip} · ` : ''}
                      {t('account.s_last_used')}: {fmt(s.last_used_at ?? s.created_at)}
                    </p>
                  </div>
                </div>
                {s.current ? (
                  <Badge
                    variant="success"
                    className="h-9 w-28 shrink-0 justify-center px-3 text-sm"
                  >
                    {t('account.s_current')}
                  </Badge>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-28 shrink-0"
                    disabled={revoke.isPending}
                    onClick={() =>
                      revoke.mutate(s.id, {
                        onSuccess: () => toast.success(t('account.s_revoked')),
                        onError: (e) => toast.error(apiMessage(e)),
                      })
                    }
                  >
                    {t('account.s_revoke')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
