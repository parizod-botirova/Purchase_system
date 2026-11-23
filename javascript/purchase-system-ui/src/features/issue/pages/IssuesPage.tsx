import { AlertCircle, CheckCircle2, Clock, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { StatCard } from '@/shared/components/widgets/StatCard'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { apiMessage } from '@/shared/libs/apiError'
import { IssueDetailDialog } from '../components/IssueDetailDialog'
import { IssuesTable } from '../components/IssuesTable'
import type { IssueSort } from '../types/issue.types'
import { useIssueStats, useIssues } from '../queries/issue.queries'

const STATUSES = ['new', 'in_progress', 'answered', 'closed']
const TYPES = ['price', 'document', 'deadline', 'other']

export function IssuesPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<{
    page: number
    limit: number
    status: string
    type: string
    mine: string
    sort: IssueSort
    order: 'asc' | 'desc'
  }>({ page: 1, limit: 14, status: '', type: '', mine: '', sort: 'created_at', order: 'desc' })
  const [openId, setOpenId] = useState<string>()
  const issues = useIssues(filter)
  const stats = useIssueStats()

  function patch(p: Partial<typeof filter>) {
    setFilter((f) => ({ ...f, page: 1, ...p }))
  }

  function onSort(field: IssueSort) {
    setFilter((f) => ({
      ...f,
      page: 1,
      sort: field,
      order: f.sort === field && f.order === 'asc' ? 'desc' : 'asc',
    }))
  }

  const s = stats.data

  return (
    <div className="space-y-6">
      <PageHeader title={t('issue.title')} description={t('issue.subtitle')} />

      <div>
        <div className="mb-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('issue.stat_total')} value={s?.total ?? '—'} icon={ListChecks} />
        <StatCard label={t('issue.stat_open')} value={s?.open ?? '—'} icon={AlertCircle} tone="warning" />
        <StatCard label={t('issue.stat_overdue')} value={s?.overdue ?? '—'} icon={Clock} tone="danger" />
        <StatCard label={t('issue.stat_closed')} value={s?.closed ?? '—'} icon={CheckCircle2} tone="muted" />
      </div>

      <div>
        <div className="mb-1 flex flex-wrap items-center justify-end gap-3">
          <Select
            value={filter.status || 'all'}
            onValueChange={(v) => patch({ status: v === 'all' ? '' : v })}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('issue.all_statuses')}</SelectItem>
              {STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {t(`issue.statuses.${st}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filter.type || 'all'}
            onValueChange={(v) => patch({ type: v === 'all' ? '' : v })}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('issue.all_types')}</SelectItem>
              {TYPES.map((ty) => (
                <SelectItem key={ty} value={ty}>
                  {t(`issue.types.${ty}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filter.mine || 'all'}
            onValueChange={(v) => patch({ mine: v === 'all' ? '' : v })}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('issue.all')}</SelectItem>
              <SelectItem value="true">{t('issue.mine')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {issues.isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : issues.isError ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="mb-3 text-sm text-destructive">{apiMessage(issues.error)}</p>
            <Button variant="outline" onClick={() => void issues.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <>
            <IssuesTable
              rows={issues.data?.data ?? []}
              onOpen={(i) => setOpenId(i.id)}
              sort={filter.sort}
              order={filter.order}
              onSort={onSort}
            />
            <div className="pt-3">
              <TablePagination
                page={filter.page}
                limit={filter.limit}
                total={issues.data?.meta?.total ?? 0}
                onPage={(page) => setFilter((f) => ({ ...f, page }))}
                onLimit={(limit) => setFilter((f) => ({ ...f, page: 1, limit }))}
              />
            </div>
          </>
        )}
      </div>
      </div>

      <IssueDetailDialog issueId={openId} open={Boolean(openId)} onClose={() => setOpenId(undefined)} />
    </div>
  )
}
