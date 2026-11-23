import { Plus, Search, Users as UsersIcon, UserCheck, UserX } from 'lucide-react'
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
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { StatCard } from '@/shared/components/widgets/StatCard'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { apiMessage } from '@/shared/libs/apiError'
import { UserCreateDialog } from '../components/users/UserCreateDialog'
import { UsersTable } from '../components/users/UsersTable'
import { usePermission } from '../hooks/usePermission'
import { useRoles } from '../queries/roles.queries'
import { useUserStats, useUsers, type UserSort, type UsersFilter } from '../queries/users.queries'

export function UsersPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<UsersFilter>({
    page: 1,
    limit: 14,
    sort: 'created_at',
    order: 'desc',
  })
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const canCreate = usePermission('users:create')
  const roles = useRoles()
  const q = useUsers(filter)
  const stats = useUserStats()

  function patch(p: Partial<UsersFilter>) {
    setFilter((f) => ({ ...f, page: 1, ...p }))
  }

  function onSort(field: UserSort) {
    setFilter((f) => ({
      ...f,
      page: 1,
      sort: field,
      order: f.sort === field && f.order === 'asc' ? 'desc' : 'asc',
    }))
  }

  const s = stats.data
  const pct = (part?: number, total?: number) =>
    part != null && total ? t('users.of_total', { pct: Math.round((part / total) * 100) }) : undefined

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('users.title')}
        description={t('users.subtitle')}
        actions={
          canCreate && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> {t('users.create')}
            </Button>
          )
        }
      />

      <div>
        <div className="mb-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label={t('users.stats_total')} value={s?.total ?? '—'} icon={UsersIcon} />
        <StatCard
          label={t('users.stats_active')}
          value={s?.active ?? '—'}
          icon={UserCheck}
          tone="success"
          sub={pct(s?.active, s?.total)}
        />
        <StatCard
          label={t('users.stats_inactive')}
          value={s?.inactive ?? '—'}
          icon={UserX}
          tone="danger"
          sub={pct(s?.inactive, s?.total)}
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
            value={filter.status ?? 'all'}
            onValueChange={(v) => patch({ status: v === 'all' ? undefined : v })}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('users.all_statuses')}</SelectItem>
              <SelectItem value="active">{t('users.status_active')}</SelectItem>
              <SelectItem value="inactive">{t('users.status_inactive')}</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={filter.role ?? 'all'}
            onValueChange={(v) => patch({ role: v === 'all' ? undefined : v })}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('users.all_roles')}</SelectItem>
              {roles.data?.map((r) => (
                <SelectItem key={r.id} value={r.code}>
                  {r.name_uz}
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
        ) : !q.data?.data.length ? (
          <p className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
            {t('users.empty')}
          </p>
        ) : (
          <>
            <UsersTable
              users={q.data.data}
              sort={filter.sort ?? 'created_at'}
              order={filter.order ?? 'desc'}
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

      <UserCreateDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}
