import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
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
import { Plus, Search } from '@/shared/components/widgets/Icons'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { useClientTable } from '@/shared/hooks/useClientTable'
import { apiMessage } from '@/shared/libs/apiError'
import { DelegationFormDialog } from '../components/delegations/DelegationFormDialog'
import { useDelegations, useRevokeDelegation } from '../queries/delegations.queries'
import { useUsers } from '../queries/users.queries'
import type { Delegation } from '../types/identity.types'

const fmtDate = (iso: string) => iso.split('-').reverse().join('.')

export function DelegationsPage() {
  const { t } = useTranslation()
  const dels = useDelegations()
  const users = useUsers({ page: 1, limit: 100 })
  const revoke = useRevokeDelegation()
  const [createOpen, setCreateOpen] = useState(false)
  const [toRevoke, setToRevoke] = useState<Delegation | null>(null)
  const [status, setStatus] = useState('all')

  const nameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const u of users.data?.data ?? []) map.set(u.id, u.number)
    return (id: string) => map.get(id) ?? id.slice(0, 8)
  }, [users.data])

  const byStatus = useMemo(() => {
    const all = dels.data ?? []
    if (status === 'active') return all.filter((d) => !d.revoked_at)
    if (status === 'revoked') return all.filter((d) => d.revoked_at)
    return all
  }, [dels.data, status])
  const table = useClientTable(byStatus, (d) => [
    nameById(d.user_id),
    nameById(d.delegate_id),
    d.reason,
  ])

  async function confirmRevoke() {
    if (!toRevoke) return
    try {
      await revoke.mutateAsync(toRevoke.id)
      toast.success(t('delegations.revoked'))
      setToRevoke(null)
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('delegations.title')}
        description={t('delegations.subtitle')}
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus /> {t('delegations.create')}
          </Button>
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
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v)
              table.setPage(1)
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('delegations.all_statuses')}</SelectItem>
              <SelectItem value="active">{t('delegations.active')}</SelectItem>
              <SelectItem value="revoked">{t('delegations.revoked_status')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {dels.isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : dels.isError ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="mb-3 text-sm text-destructive">{apiMessage(dels.error)}</p>
            <Button variant="outline" onClick={() => void dels.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <>
            <Table containerClassName="h-[600px]">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('delegations.user')}</TableHead>
                  <TableHead>{t('delegations.delegate')}</TableHead>
                  <TableHead>{t('delegations.period')}</TableHead>
                  <TableHead>{t('delegations.reason')}</TableHead>
                  <TableHead>{t('users.status')}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center text-sm text-muted-foreground">
                      {t('delegations.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  table.rows.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">{nameById(d.user_id)}</TableCell>
                      <TableCell>{nameById(d.delegate_id)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {fmtDate(d.starts_on)} – {fmtDate(d.ends_on)}
                      </TableCell>
                      <TableCell className="max-w-48 truncate text-muted-foreground">
                        {d.reason}
                      </TableCell>
                      <TableCell>
                        <Badge variant={d.revoked_at ? 'secondary' : 'success'}>
                          {d.revoked_at ? t('delegations.revoked_status') : t('delegations.active')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {!d.revoked_at && (
                          <Button variant="ghost" size="sm" onClick={() => setToRevoke(d)}>
                            {t('delegations.revoke')}
                          </Button>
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

      <DelegationFormDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      <Dialog
        open={Boolean(toRevoke)}
        onClose={() => setToRevoke(null)}
        title={t('delegations.revoke')}
        footer={
          <>
            <Button variant="outline" onClick={() => setToRevoke(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmRevoke()}
              disabled={revoke.isPending}
            >
              {t('delegations.revoke')}
            </Button>
          </>
        }
      >
        <p className="py-2 text-sm text-muted-foreground">{t('delegations.revoke_confirm')}</p>
      </Dialog>
    </div>
  )
}
