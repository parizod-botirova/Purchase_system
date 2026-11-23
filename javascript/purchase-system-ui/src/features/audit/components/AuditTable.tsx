import { useTranslation } from 'react-i18next'
import { Badge } from '@/shared/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { SortHeader } from '@/shared/components/widgets/SortHeader'
import { formatDate } from '@/shared/libs/format'
import { eventKey, humanizeEvent } from '../libs/eventLabel'
import type { AuditLog, AuditSort } from '../types/audit.types'

interface Props {
  logs: AuditLog[]
  onOpen: (id: string) => void
  sort: AuditSort
  order: 'asc' | 'desc'
  onSort: (field: AuditSort) => void
}

export function AuditTable({ logs, onOpen, sort, order, onSort }: Props) {
  const { t } = useTranslation()

  function label(action: string): string {
    const key = eventKey(action)
    return key ? t(`audit.events.${key}`) : humanizeEvent(action)
  }

  return (
    <Table containerClassName="h-[600px]">
      <TableHeader>
        <TableRow>
          <TableHead>
            <SortHeader label={t('audit.when')} field="created_at" sort={sort} order={order} onSort={onSort} />
          </TableHead>
          <TableHead>{t('audit.actor')}</TableHead>
          <TableHead>{t('audit.action')}</TableHead>
          <TableHead>
            <SortHeader label={t('audit.entity')} field="aggregate" sort={sort} order={order} onSort={onSort} />
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {logs.map((log) => (
          <TableRow key={log.id} className="cursor-pointer" onClick={() => onOpen(log.id)}>
            <TableCell className="whitespace-nowrap text-muted-foreground">
              {formatDate(log.occurred_at, true)}
            </TableCell>
            <TableCell>
              {log.actor ? (
                <span>
                  <span className="font-medium">{log.actor.number}</span>{' '}
                  <span className="text-muted-foreground">{log.actor.name}</span>
                </span>
              ) : (
                <span className="text-muted-foreground">{t('audit.system')}</span>
              )}
              {log.on_behalf_of && (
                <div className="text-xs text-muted-foreground">
                  {t('audit.on_behalf_of')}: {log.on_behalf_of.number}
                </div>
              )}
            </TableCell>
            <TableCell className="font-medium">{label(log.action)}</TableCell>
            <TableCell>
              <Badge variant="secondary">{log.entity_type}</Badge>
              {log.entity_id && (
                <span className="ml-2 text-xs text-muted-foreground">
                  {log.entity_id.slice(0, 8)}
                </span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
