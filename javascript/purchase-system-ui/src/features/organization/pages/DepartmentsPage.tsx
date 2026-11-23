import { Building2, CheckCircle2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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
import { DepartmentCardDialog } from '../components/departments/DepartmentCardDialog'
import { DepartmentFormDialog } from '../components/departments/DepartmentFormDialog'
import { DepartmentsTable } from '../components/departments/DepartmentsTable'
import {
  useDepartmentStats,
  useDepartments,
  type DeptFilter,
} from '../queries/organization.queries'
import type { Department, DeptSort } from '../types/organization.types'

export function DepartmentsPage() {
  const { t } = useTranslation()
  const canCreate = usePermission('departments:create')
  const canEdit = usePermission('departments:update')
  const [filter, setFilter] = useState<DeptFilter>({
    page: 1,
    limit: 14,
    sort: 'name_uz',
    order: 'asc',
  })
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Department | null>(null)
  const [cardSlug, setCardSlug] = useState<string | null>(null)
  const q = useDepartments(filter)
  const stats = useDepartmentStats()

  function patch(p: Partial<DeptFilter>) {
    setFilter((f) => ({ ...f, page: 1, ...p }))
  }

  function onSort(field: DeptSort) {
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
      <PageHeader
        title={t('departments.title')}
        description={t('departments.subtitle')}
        actions={
          canCreate && (
            <Button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <Plus /> {t('departments.create')}
            </Button>
          )
        }
      />

      <div>
        <div className="mb-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label={t('departments.stat_total')} value={s?.total ?? '—'} icon={Building2} />
        <StatCard
          label={t('departments.stat_active')}
          value={s?.active ?? '—'}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label={t('departments.stat_inactive')}
          value={s?.inactive ?? '—'}
          icon={XCircle}
          tone="muted"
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
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('common.search')}
              className="w-64 pl-9"
            />
          </form>
          <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
            <Select
              value={filter.active ?? 'all'}
              onValueChange={(v) => patch({ active: v === 'all' ? undefined : v })}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('departments.all')}</SelectItem>
                <SelectItem value="true">{t('departments.active')}</SelectItem>
                <SelectItem value="false">{t('departments.inactive')}</SelectItem>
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
        ) : !q.data?.data.length ? (
          <p className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
            {t('departments.empty')}
          </p>
        ) : (
          <>
            <DepartmentsTable
              departments={q.data.data}
              onOpen={setCardSlug}
              onEdit={(d) => {
                setEditing(d)
                setFormOpen(true)
              }}
              canEdit={canEdit}
              sort={filter.sort ?? 'name_uz'}
              order={filter.order ?? 'asc'}
              onSort={onSort}
            />
            <div className="pt-3">
              <TablePagination
                page={filter.page}
                limit={filter.limit}
                total={q.data.meta?.total ?? 0}
                onPage={(page) => setFilter((f) => ({ ...f, page }))}
                onLimit={(limit) => setFilter((f) => ({ ...f, page: 1, limit }))}
              />
            </div>
          </>
        )}
      </div>
      </div>

      <DepartmentFormDialog open={formOpen} onClose={() => setFormOpen(false)} department={editing} />
      <DepartmentCardDialog slug={cardSlug} onClose={() => setCardSlug(null)} />
    </div>
  )
}
