import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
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
import { CheckCircle2, ClipboardList, PencilLine, XCircle } from 'lucide-react'
import { Plus, Search } from '@/shared/components/widgets/Icons'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { StatCard } from '@/shared/components/widgets/StatCard'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { apiMessage } from '@/shared/libs/apiError'
import { PlanPositionCardDialog } from '../components/PlanPositionCardDialog'
import { PlanPositionFormDialog } from '../components/PlanPositionFormDialog'
import { PlanPositionsTable } from '../components/PlanPositionsTable'
import {
  useApprovePlanYear,
  useClosePlanYear,
  useCreatePlanYear,
  usePlanDepartments,
  usePlanPositionStats,
  usePlanPositions,
  usePlanYears,
} from '../queries/planning.queries'
import type { PlanPosition, PlanSort } from '../types/planning.types'

export function PlanPage() {
  const { t } = useTranslation()
  const canCreate = usePermission('plan:create')
  const canApprove = usePermission('plan:approve')
  const years = usePlanYears()
  const depts = usePlanDepartments()
  const createYear = useCreatePlanYear()
  const approveYear = useApprovePlanYear()
  const closeYear = useClosePlanYear()

  const [pickedYear, setPickedYear] = useState('')
  const [newYear, setNewYear] = useState(String(new Date().getFullYear() + 1))
  const [filter, setFilter] = useState<{
    page: number
    limit: number
    department_id: string
    status: string
    search: string
    sort: PlanSort
    order: 'asc' | 'desc'
  }>({
    page: 1,
    limit: 14,
    department_id: '',
    status: '',
    search: '',
    sort: 'number',
    order: 'desc',
  })
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [cardId, setCardId] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()
  const [tab, setTabState] = useState<'plan' | 'unplanned' | 'overdue'>(
    params.get('overdue') === 'true' ? 'overdue' : 'plan',
  )
  function setTab(k: typeof tab) {
    setTabState(k)
    // keep the dashboard deep link (?overdue=true) in sync with the tab
    const next = new URLSearchParams(params)
    if (k === 'overdue') next.set('overdue', 'true')
    else next.delete('overdue')
    setParams(next, { replace: true })
  }

  const yearList = years.data?.data ?? []
  const currentYear = new Date().getFullYear()
  const defaultYear = yearList.find((y) => y.year === currentYear) ?? yearList[0]
  const activeYearId = pickedYear || defaultYear?.id || ''
  const activeYear = yearList.find((y) => y.id === activeYearId)

  const positions = usePlanPositions(
    {
      ...filter,
      plan_year_id: activeYearId,
      unplanned: tab === 'overdue' ? undefined : tab === 'unplanned',
      overdue: tab === 'overdue',
    },
    Boolean(activeYearId),
  )
  const unplannedCount = usePlanPositions(
    { page: 1, limit: 1, plan_year_id: activeYearId, unplanned: true },
    Boolean(activeYearId),
  )
  const overdueCount = usePlanPositions(
    { page: 1, limit: 1, plan_year_id: activeYearId, overdue: true },
    Boolean(activeYearId),
  )
  const stats = usePlanPositionStats(activeYearId, Boolean(activeYearId))

  function onSort(field: PlanSort) {
    setFilter((f) => ({
      ...f,
      page: 1,
      sort: field,
      order: f.sort === field && f.order === 'asc' ? 'desc' : 'asc',
    }))
  }
  const deptMap = useMemo(() => {
    const m = new Map<string, string>()
    depts.data?.data.forEach((d) => m.set(d.id, d.name_uz))
    return m
  }, [depts.data])

  function patch(p: Partial<typeof filter>) {
    setFilter((f) => ({ ...f, page: 1, ...p }))
  }

  async function run(p: Promise<unknown>, ok: string) {
    try {
      await p
      toast.success(t(ok))
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('planning.title')}
        description={t('planning.subtitle')}
        actions={
          <>
            {yearList.length > 0 && (
              <>
                <Select value={activeYearId} onValueChange={(v) => setPickedYear(v)}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {yearList.map((y) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {activeYear && (
                  <Badge
                    className="h-10 px-4 text-sm"
                    variant={
                      activeYear.status === 'approved'
                        ? 'success'
                        : activeYear.status === 'closed'
                          ? 'secondary'
                          : 'warning'
                    }
                  >
                    {t(`planning.year_statuses.${activeYear.status}`)}
                  </Badge>
                )}
                {canApprove && activeYear?.status === 'collecting' && (
                  <Button
                    onClick={() =>
                      void run(approveYear.mutateAsync(activeYear.id), 'planning.year_approved')
                    }
                    disabled={approveYear.isPending}
                  >
                    {t('planning.approve_year')}
                  </Button>
                )}
                {canApprove && activeYear?.status === 'approved' && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      void run(closeYear.mutateAsync(activeYear.id), 'planning.year_closed')
                    }
                    disabled={closeYear.isPending}
                  >
                    {t('planning.close_year')}
                  </Button>
                )}
                {/* collecting year → annual plan (RJ-…); approved year → unplanned (RT-…) */}
                {canCreate && activeYear && activeYear.status !== 'closed' && (
                  <Button
                    onClick={() => {
                      setEditId(null)
                      setFormOpen(true)
                    }}
                  >
                    <Plus /> {t('planning.add_position')}
                  </Button>
                )}
              </>
            )}
            {canCreate && (
              <>
                <Input
                  type="number"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  className="w-24"
                />
                <Button
                  variant="outline"
                  onClick={() =>
                    void run(createYear.mutateAsync(Number(newYear)), 'planning.year_created')
                  }
                  disabled={createYear.isPending}
                >
                  {t('planning.new_year')}
                </Button>
              </>
            )}
          </>
        }
      />

      {years.isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : !yearList.length ? (
        <p className="border-border text-muted-foreground rounded-lg border p-8 text-center text-sm">
          {t('planning.no_years')}
        </p>
      ) : (
        <>
          <div>
            <div className="mb-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label={t('planning.stat_total')}
                value={stats.data?.total ?? '—'}
                icon={ClipboardList}
              />
              <StatCard
                label={t('planning.stat_approved')}
                value={stats.data?.approved ?? '—'}
                icon={CheckCircle2}
                tone="success"
              />
              <StatCard
                label={t('planning.stat_draft')}
                value={stats.data?.draft ?? '—'}
                icon={PencilLine}
                tone="warning"
              />
              <StatCard
                label={t('planning.stat_cancelled')}
                value={stats.data?.cancelled ?? '—'}
                icon={XCircle}
                tone="danger"
              />
            </div>

            <div>
              <div className="border-border mb-3 flex gap-6 border-b text-sm">
                {(['plan', 'unplanned', 'overdue'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setTab(k)
                      patch({})
                    }}
                    className={
                      tab === k
                        ? `${k === 'overdue' ? 'border-destructive text-destructive' : 'border-primary text-primary'} -mb-px border-b-2 pb-2 font-semibold`
                        : `${k === 'overdue' && (overdueCount.data?.meta?.total ?? 0) > 0 ? 'text-destructive' : 'text-muted-foreground'} hover:text-foreground pb-2`
                    }
                  >
                    {k === 'plan'
                      ? t('planning.tab_plan')
                      : k === 'unplanned'
                        ? t('planning.tab_unplanned', { n: unplannedCount.data?.meta?.total ?? 0 })
                        : t('plan_decision.tab_overdue', { n: overdueCount.data?.meta?.total ?? 0 })}
                  </button>
                ))}
              </div>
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
                    value={filter.department_id || 'all'}
                    onValueChange={(v) => patch({ department_id: v === 'all' ? '' : v })}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('planning.all_departments')}</SelectItem>
                      {depts.data?.data.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name_uz}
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
                      <SelectItem value="all">{t('planning.all_statuses')}</SelectItem>
                      <SelectItem value="draft">{t('planning.statuses.draft')}</SelectItem>
                      <SelectItem value="approved">{t('planning.statuses.approved')}</SelectItem>
                      <SelectItem value="cancelled">{t('planning.statuses.cancelled')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {tab === 'overdue' && (
                <p className="text-muted-foreground mb-3 text-xs">{t('plan_decision.tab_hint')}</p>
              )}
              {positions.isLoading ? (
                <div className="flex justify-center py-16">
                  <Spinner />
                </div>
              ) : positions.isError ? (
                <div className="border-border rounded-lg border p-8 text-center">
                  <p className="text-destructive mb-3 text-sm">{apiMessage(positions.error)}</p>
                  <Button variant="outline" onClick={() => void positions.refetch()}>
                    {t('common.retry')}
                  </Button>
                </div>
              ) : !positions.data?.data.length ? (
                tab === 'overdue' ? (
                  <p className="border-border text-muted-foreground rounded-lg border p-8 text-center text-sm">
                    {t('plan_decision.none_overdue')}
                  </p>
                ) : (
                <p className="border-border text-muted-foreground rounded-lg border p-8 text-center text-sm">
                  {t('planning.no_positions')}
                </p>
                )
              ) : (
                <>
                  <PlanPositionsTable
                    positions={positions.data.data}
                    deptName={(id) => deptMap.get(id) ?? id}
                    onOpen={(p: PlanPosition) => setCardId(p.id)}
                    onEdit={(p: PlanPosition) => {
                      setEditId(p.id)
                      setFormOpen(true)
                    }}
                    canEdit={canCreate && activeYear?.status === 'collecting'}
                    unplanned={tab === 'unplanned'}
                    sort={filter.sort}
                    order={filter.order}
                    onSort={onSort}
                  />
                  <div className="pt-3">
                    <TablePagination
                      page={filter.page}
                      limit={filter.limit}
                      total={positions.data.meta?.total ?? 0}
                      onPage={(page) => setFilter((f) => ({ ...f, page }))}
                      onLimit={(limit) => setFilter((f) => ({ ...f, page: 1, limit }))}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {activeYearId && (
        <PlanPositionFormDialog
          open={formOpen}
          onClose={() => setFormOpen(false)}
          planYearId={activeYearId}
          planYear={activeYear?.year ?? null}
          unplanned={activeYear?.status === 'approved'}
          editId={editId}
        />
      )}
      <PlanPositionCardDialog id={cardId} onClose={() => setCardId(null)} />
    </div>
  )
}
