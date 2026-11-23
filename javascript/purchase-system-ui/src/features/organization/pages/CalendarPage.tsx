import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { DateRangePicker, type DateRange } from '@/shared/components/widgets/DateRangePicker'
import { Plus, Search, Trash2 } from '@/shared/components/widgets/Icons'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { useClientTable } from '@/shared/hooks/useClientTable'
import { apiMessage } from '@/shared/libs/apiError'
import { CalendarDayDialog } from '../components/calendar/CalendarDayDialog'
import { useCalendar, useDeleteCalendarDay } from '../queries/organization.queries'
import type { CalendarDay, CalendarKind } from '../types/organization.types'

const KIND_VARIANT: Record<CalendarKind, 'destructive' | 'secondary' | 'success'> = {
  holiday: 'destructive',
  day_off: 'secondary',
  working_day: 'success',
}
const KINDS: CalendarKind[] = ['holiday', 'day_off', 'working_day']

export function CalendarPage() {
  const { t } = useTranslation()
  const canEdit = usePermission('calendar:update')
  const [year] = useState(2026)
  const q = useCalendar(year)
  const del = useDeleteCalendarDay()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CalendarDay | null>(null)
  const [kind, setKind] = useState('all')
  const [range, setRange] = useState<DateRange>({ from: null, to: null })

  const filtered = useMemo(() => {
    let all = q.data?.data ?? []
    if (kind !== 'all') all = all.filter((d) => d.kind === kind)
    if (range.from) all = all.filter((d) => d.day_date >= range.from!)
    if (range.to) all = all.filter((d) => d.day_date <= range.to!)
    return all
  }, [q.data, kind, range])
  const table = useClientTable(filtered, (d) => [d.name_uz, d.day_date])

  async function remove(date: string) {
    try {
      await del.mutateAsync(date)
      toast.success(t('calendar.deleted'))
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t('calendar.title')} · ${year}`}
        description={t('calendar.subtitle')}
        actions={
          canEdit && (
            <Button
              onClick={() => {
                setEditing(null)
                setOpen(true)
              }}
            >
              <Plus /> {t('calendar.add_day')}
            </Button>
          )
        }
      />

      <div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={table.search}
              onChange={(e) => table.setSearch(e.target.value)}
              placeholder={t('common.search')}
              className="w-64 pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <DateRangePicker
              value={range}
              onChange={(r) => {
                setRange(r)
                table.setPage(1)
              }}
            />
            <Select
              value={kind}
              onValueChange={(v) => {
                setKind(v)
                table.setPage(1)
              }}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('calendar.all_kinds')}</SelectItem>
                {KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(`calendar.kind_${k}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {q.isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : q.isError ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="mb-3 text-sm text-destructive">{apiMessage(q.error)}</p>
            <Button variant="outline" onClick={() => void q.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <>
            <Table containerClassName="h-[600px]">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('calendar.date')}</TableHead>
                  <TableHead>{t('calendar.kind')}</TableHead>
                  <TableHead>{t('calendar.name')}</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-40 text-center text-sm text-muted-foreground">
                      {t('calendar.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  table.rows.map((d) => (
                    <TableRow key={d.day_date}>
                      <TableCell className="font-medium">
                        {d.day_date.split('-').reverse().join('.')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={KIND_VARIANT[d.kind]}>{t(`calendar.kind_${d.kind}`)}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{d.name_uz ?? '—'}</TableCell>
                      <TableCell className="text-right">
                        {canEdit && (
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditing(d)
                                setOpen(true)
                              }}
                            >
                              {t('common.edit')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={t('common.delete')}
                              onClick={() => void remove(d.day_date)}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className="pt-3">
              <TablePagination
                page={table.page}
                limit={table.limit}
                total={table.total}
                onPage={table.setPage}
                onLimit={table.setLimit}
              />
            </div>
          </>
        )}
      </div>

      <CalendarDayDialog open={open} onClose={() => setOpen(false)} day={editing} year={year} />
    </div>
  )
}
