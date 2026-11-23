import { Activity, AlertTriangle, CheckCircle2, ClipboardList } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { Plus, Search } from '@/shared/components/widgets/Icons'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { StatCard } from '@/shared/components/widgets/StatCard'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { apiMessage } from '@/shared/libs/apiError'
import { useExportPurchases } from '@/features/reporting/queries/reporting.queries'
import { PurchasesTable } from '../components/PurchasesTable'
import { ColumnPicker } from '../list/ColumnPicker'
import { buildColumns } from '../list/columns'
import { useListColumns, useListRole } from '../list/useListColumns'
import { StartPurchaseDialog } from '../components/StartPurchaseDialog'
import type { PurchaseSort } from '../types/procurement.types'
import {
  usePurchaseDepartments,
  usePurchaseStats,
  usePurchases,
} from '../queries/procurement.queries'

const STAGES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const STATUSES = ['active', 'returned', 'stopped', 'completed']

export function PurchasesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const canCreateAny = usePermission('purchases:create')
  const canCreateOwn = usePermission('purchases:create:own_department')
  const canCreate = canCreateAny || canCreateOwn
  const depts = usePurchaseDepartments()
  const [searchParams] = useSearchParams()

  const [filter, setFilter] = useState<{
    page: number
    limit: number
    stage: string
    status: string
    method: string
    department_id: string
    search: string
    overdue: string
    sort: PurchaseSort
    order: 'asc' | 'desc'
  }>({
    page: 1,
    limit: 14,
    stage: searchParams.get('stage') ?? '',
    status: searchParams.get('status') ?? '',
    method: '',
    department_id: searchParams.get('department_id') ?? '',
    search: '',
    overdue: searchParams.get('overdue') ?? '',
    sort: 'created_at',
    order: 'desc',
  })
  const [search, setSearch] = useState('')
  const [startOpen, setStartOpen] = useState(false)
  const purchases = usePurchases(filter)
  const stats = usePurchaseStats()
  const canExport = usePermission('purchases:export')
  const exportPurchases = useExportPurchases()
  const role = useListRole()
  const cols = useListColumns(role)
  const allColumns = useMemo(() => buildColumns(t), [t])
  const shown = allColumns.filter((c) => cols.visible.includes(c.id))
  const filtered = Boolean(
    filter.stage ||
    filter.status ||
    filter.method ||
    filter.department_id ||
    filter.overdue ||
    filter.search,
  )

  function onSort(field: PurchaseSort) {
    setFilter((f) => ({
      ...f,
      page: 1,
      sort: field,
      order: f.sort === field && f.order === 'asc' ? 'desc' : 'asc',
    }))
  }

  const deptOptions = useMemo(() => depts.data?.data ?? [], [depts.data])

  function patch(p: Partial<typeof filter>) {
    setFilter((f) => ({ ...f, page: 1, ...p }))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('procurement.title')}
        description={t('procurement.subtitle')}
        actions={
          canCreate && (
            <Button onClick={() => setStartOpen(true)}>
              <Plus /> {t('procurement.start')}
            </Button>
          )
        }
      />

      <div>
        <div className="mb-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={t('procurement.stat_total')}
            value={stats.data?.total ?? '—'}
            icon={ClipboardList}
          />
          <StatCard
            label={t('procurement.stat_active')}
            value={stats.data?.active ?? '—'}
            icon={Activity}
            tone="success"
          />
          <StatCard
            label={t('procurement.stat_completed')}
            value={stats.data?.completed ?? '—'}
            icon={CheckCircle2}
            tone="muted"
          />
          <StatCard
            label={t('procurement.stat_overdue')}
            value={stats.data?.overdue ?? '—'}
            icon={AlertTriangle}
            tone="danger"
          />
        </div>

        <div>
          <div className="mb-1 flex flex-wrap items-center gap-3">
            <form
              className="relative"
              onSubmit={(e) => {
                e.preventDefault()
                patch({ search })
              }}
            >
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('common.search')}
                className="w-56 pl-9"
              />
            </form>
            <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
              <Select
                value={filter.method || 'all'}
                onValueChange={(v) => patch({ method: v === 'all' ? '' : v })}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('plist.all_methods')}</SelectItem>
                  <SelectItem value="e_shop">{t('procurement.methods.e_shop')}</SelectItem>
                  <SelectItem value="auction">{t('procurement.methods.auction')}</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={filter.stage || 'all'}
                onValueChange={(v) => patch({ stage: v === 'all' ? '' : v })}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('procurement.all_stages')}</SelectItem>
                  {STAGES.map((s) => (
                    <SelectItem key={s} value={String(s)}>
                      {t('procurement.stage_n', { n: s })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={filter.status || 'all'}
                onValueChange={(v) => patch({ status: v === 'all' ? '' : v })}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('procurement.all_statuses')}</SelectItem>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`procurement.statuses.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={filter.department_id || 'all'}
                onValueChange={(v) => patch({ department_id: v === 'all' ? '' : v })}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('procurement.all_departments')}</SelectItem>
                  {deptOptions.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name_uz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={filter.overdue || 'all'}
                onValueChange={(v) => patch({ overdue: v === 'all' ? '' : v })}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('procurement.all')}</SelectItem>
                  <SelectItem value="true">{t('procurement.overdue_only')}</SelectItem>
                </SelectContent>
              </Select>
              {filtered && (
                <button
                  type="button"
                  className="text-primary text-sm font-medium hover:underline"
                  onClick={() => {
                    setSearch('')
                    patch({
                      stage: '',
                      status: '',
                      method: '',
                      department_id: '',
                      overdue: '',
                      search: '',
                    })
                  }}
                >
                  {t('plist.clear')}
                </button>
              )}
              <ColumnPicker
                columns={allColumns}
                visible={cols.visible}
                onToggle={cols.toggle}
                onReset={cols.reset}
              />
              {canExport && (
                <Button
                  variant="outline"
                  disabled={exportPurchases.isPending}
                  onClick={() =>
                    void exportPurchases
                      .mutateAsync()
                      .then(() => toast.success(t('reporting.export_ready')))
                      .catch((e: unknown) => toast.error(apiMessage(e)))
                  }
                >
                  {t('plist.excel')}
                </Button>
              )}
            </div>
          </div>

          {purchases.isLoading ? (
            <div className="flex justify-center py-16">
              <Spinner />
            </div>
          ) : purchases.isError ? (
            <div className="border-border rounded-lg border p-8 text-center">
              <p className="text-destructive mb-3 text-sm">{apiMessage(purchases.error)}</p>
              <Button variant="outline" onClick={() => void purchases.refetch()}>
                {t('common.retry')}
              </Button>
            </div>
          ) : (
            <>
              <PurchasesTable
                rows={purchases.data?.data ?? []}
                columns={shown}
                onOpen={(p) => navigate(`/purchases/${p.number}`)}
                sort={filter.sort}
                order={filter.order}
                onSort={onSort}
              />
              <div className="pt-3">
                <TablePagination
                  page={filter.page}
                  limit={filter.limit}
                  total={purchases.data?.meta?.total ?? 0}
                  onPage={(page) => setFilter((f) => ({ ...f, page }))}
                  onLimit={(limit) => setFilter((f) => ({ ...f, page: 1, limit }))}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <StartPurchaseDialog
        open={startOpen}
        onClose={() => setStartOpen(false)}
        onStarted={(number) => {
          setStartOpen(false)
          navigate(`/purchases/${number}`)
        }}
      />
    </div>
  )
}
