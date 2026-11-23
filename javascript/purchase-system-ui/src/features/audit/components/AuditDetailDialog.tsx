import { useTranslation } from 'react-i18next'
import { Dialog } from '@/shared/components/ui/dialog'
import { apiMessage } from '@/shared/libs/apiError'
import { formatDate } from '@/shared/libs/format'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { eventKey, humanizeEvent } from '../libs/eventLabel'
import { useAuditLog } from '../queries/audit.queries'

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="w-32 shrink-0 text-muted-foreground">{label}</span>
      <span className="font-medium break-all">{value}</span>
    </div>
  )
}

interface Props {
  id: string | null
  onClose: () => void
}

export function AuditDetailDialog({ id, onClose }: Props) {
  const { t } = useTranslation()
  const q = useAuditLog(id)
  const log = q.data?.data

  function label(action: string): string {
    const key = eventKey(action)
    return key ? t(`audit.events.${key}`) : humanizeEvent(action)
  }

  return (
    <Dialog open={Boolean(id)} onClose={onClose} title={t('audit.detail_title')}>
      {q.isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : q.isError ? (
        <p className="py-4 text-sm text-destructive">{apiMessage(q.error)}</p>
      ) : log ? (
        <div className="space-y-3 pb-2 text-sm">
          <DetailRow label={t('audit.action')} value={label(log.action)} />
          <DetailRow label={t('audit.when')} value={formatDate(log.occurred_at, true)} />
          <DetailRow
            label={t('audit.actor')}
            value={log.actor ? `${log.actor.number} — ${log.actor.name}` : t('audit.system')}
          />
          {log.on_behalf_of && (
            <DetailRow
              label={t('audit.on_behalf_of')}
              value={`${log.on_behalf_of.number} — ${log.on_behalf_of.name}`}
            />
          )}
          <DetailRow
            label={t('audit.entity')}
            value={`${log.entity_type}${log.entity_id ? ` · ${log.entity_id}` : ''}`}
          />
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">{t('audit.payload')}</p>
            <pre className="overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs">
              {JSON.stringify(log.payload, null, 2)}
            </pre>
          </div>
        </div>
      ) : null}
    </Dialog>
  )
}
