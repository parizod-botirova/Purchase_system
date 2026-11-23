import { CalendarClock, CalendarDays, ScrollText } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { DateRangePicker } from '@/shared/components/widgets/DateRangePicker'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { StatCard } from '@/shared/components/widgets/StatCard'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { apiMessage } from '@/shared/libs/apiError'
import { AuditDetailDialog } from '../components/AuditDetailDialog'
import { AuditTable } from '../components/AuditTable'
import { eventKey, humanizeEvent } from '../libs/eventLabel'
import type { AuditSort } from '../types/audit.types'
import {
  useAuditFacets,
  useAuditLogs,
  useAuditStats,
  type AuditFilter,
} from '../queries/audit.queries'

export function AuditLogPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<AuditFilter>({
    page: 1,
    limit: 14,
    sort: 'created_at',
    order: 'desc',
  })
  const [actor, setActor] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const logs = useAuditLogs(filter)
  const facets = useAuditFacets()
  const stats = useAuditStats()

  function patch(p: Partial<AuditFilter>) {
    setFilter((f) => ({ ...f, page: 1, ...p }))
  }

  function onSort(field: AuditSort) {
    setFilter((f) => ({
      ...f,
      page: 1,
      sort: field,
      order: f.sort === field && f.order === 'asc' ? 'desc' : 'asc',
    }))
  }

  const s = stats.data

  function eventLabel(action: string): string {
    const key = eventKey(action)
    return key ? t(`audit.events.${key}`) : humanizeEvent(action)
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('audit.title')} description={t('audit.subtitle')} />

      <div>
        <div className="mb-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label={t('audit.stat_total')} value={s?.total ?? '—'} icon={ScrollText} />
        <StatCard
          label={t('audit.stat_today')}
          value={s?.today ?? '—'}
          icon={CalendarClock}
          tone="success"
        />
        <StatCard
          label={t('audit.stat_week')}
          value={s?.this_week ?? '—'}
          icon={CalendarDays}
          tone="muted"
        />
      </div>

      <div>
        <div className="mb-1 flex flex-wrap items-end gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            patch({ actor_number: actor || undefined })
          }}
        >
          <Input
            value={actor}
            onChange={(e) => setActor(e.target.value)}
            placeholder={t('audit.actor_search')}
            className="w-40"
          />
        </form>
        <div className="flex flex-wrap items-end gap-3 sm:ml-auto">
        <Select
          value={filter.entity_type ?? 'all'}
          onValueChange={(v) => patch({ entity_type: v === 'all' ? undefined : v })}
        >
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('audit.all_entities')}</SelectItem>
            {facets.data?.data.entity_types.map((et) => (
              <SelectItem key={et} value={et}>
                {et}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filter.event ?? 'all'}
          onValueChange={(v) => patch({ event: v === 'all' ? undefined : v })}
        >
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('audit.all_actions')}</SelectItem>
            {facets.data?.data.events.map((ev) => (
              <SelectItem key={ev} value={ev}>
                {eventLabel(ev)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DateRangePicker
          value={{ from: filter.from ?? null, to: filter.to ?? null }}
          onChange={(r) => patch({ from: r.from ?? undefined, to: r.to ?? undefined })}
        />
        </div>
      </div>

        {logs.isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : logs.isError ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="mb-3 text-sm text-destructive">{apiMessage(logs.error)}</p>
            <Button variant="outline" onClick={() => void logs.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : !logs.data?.data.length ? (
          <p className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
            {t('audit.empty')}
          </p>
        ) : (
          <>
            <AuditTable
              logs={logs.data.data}
              onOpen={setOpenId}
              sort={filter.sort ?? 'created_at'}
              order={filter.order ?? 'desc'}
              onSort={onSort}
            />
            <div className="pt-3">
              <TablePagination
                page={filter.page}
                limit={filter.limit}
                total={logs.data.meta?.total ?? 0}
                onPage={(page) => setFilter((f) => ({ ...f, page }))}
                onLimit={(limit) => setFilter((f) => ({ ...f, page: 1, limit }))}
              />
            </div>
          </>
        )}
      </div>
      </div>

      <AuditDetailDialog id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
