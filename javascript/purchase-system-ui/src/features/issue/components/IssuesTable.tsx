import { useTranslation } from 'react-i18next'
import { Badge } from '@/shared/components/ui/badge'
import { SortHeader } from '@/shared/components/widgets/SortHeader'
import { formatDate } from '@/shared/libs/format'
import type { IssueListItem, IssueSort, IssueStatus } from '../types/issue.types'

const STATUS_VARIANT: Record<IssueStatus, 'secondary' | 'warning' | 'success' | 'destructive'> = {
  new: 'destructive',
  in_progress: 'warning',
  answered: 'success',
  closed: 'secondary',
}

export function IssuesTable({
  rows,
  onOpen,
  sort,
  order,
  onSort,
}: {
  rows: IssueListItem[]
  onOpen: (i: IssueListItem) => void
  sort: IssueSort
  order: 'asc' | 'desc'
  onSort: (field: IssueSort) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="h-[600px] overflow-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-muted text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">
              <SortHeader label={t('issue.number')} field="number" sort={sort} order={order} onSort={onSort} />
            </th>
            <th className="px-4 py-3 font-medium">{t('issue.type')}</th>
            <th className="px-4 py-3 font-medium">{t('issue.purchase')}</th>
            <th className="px-4 py-3 font-medium">
              <SortHeader label={t('issue.status')} field="status" sort={sort} order={order} onSort={onSort} />
            </th>
            <th className="px-4 py-3 font-medium">
              <SortHeader label={t('issue.created')} field="created_at" sort={sort} order={order} onSort={onSort} />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-24 text-center text-sm text-muted-foreground">
                {t('issue.empty')}
              </td>
            </tr>
          )}
          {rows.map((i) => (
            <tr
              key={i.id}
              onClick={() => onOpen(i)}
              className="cursor-pointer border-t border-border hover:bg-muted/40"
            >
              <td className="px-4 py-3 font-medium">{i.number}</td>
              <td className="px-4 py-3">{t(`issue.types.${i.type}`)}</td>
              <td className="px-4 py-3 text-muted-foreground">{i.purchase_number ?? '—'}</td>
              <td className="px-4 py-3">
                <Badge variant={STATUS_VARIANT[i.status]}>{t(`issue.statuses.${i.status}`)}</Badge>
              </td>
              <td className="px-4 py-3 text-muted-foreground">{formatDate(i.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
