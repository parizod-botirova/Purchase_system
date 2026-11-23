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
import { Menu, MenuItem } from '@/shared/components/widgets/Menu'
import { MoreHorizontal, Plus, Search } from '@/shared/components/widgets/Icons'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { useClientTable } from '@/shared/hooks/useClientTable'
import { apiMessage } from '@/shared/libs/apiError'
import { RoleFormDialog } from '../components/roles/RoleFormDialog'
import { RolePermissionsDialog } from '../components/roles/RolePermissionsDialog'
import { usePermission } from '../hooks/usePermission'
import { useDeleteRole, useRoles } from '../queries/roles.queries'
import type { Role } from '../types/identity.types'

export function RolesPage() {
  const { t } = useTranslation()
  const roles = useRoles()
  const del = useDeleteRole()
  const canCreate = usePermission('roles:create')
  const canUpdate = usePermission('roles:update')
  const canPerms = usePermission('roles:update:permissions')
  const canDelete = usePermission('roles:delete')

  const [createOpen, setCreateOpen] = useState(false)
  const [editRole, setEditRole] = useState<Role | null>(null)
  const [permsRole, setPermsRole] = useState<Role | null>(null)
  const [toDelete, setToDelete] = useState<Role | null>(null)
  const [type, setType] = useState('all')

  const byType = useMemo(() => {
    const all = roles.data ?? []
    if (type === 'system') return all.filter((r) => r.is_system)
    if (type === 'custom') return all.filter((r) => !r.is_system)
    return all
  }, [roles.data, type])
  const table = useClientTable(byType, (r) => [r.name_uz, r.code, r.id_prefix])

  async function confirmDelete() {
    if (!toDelete) return
    try {
      await del.mutateAsync(toDelete.id)
      toast.success(t('roles.deleted'))
      setToDelete(null)
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('roles.title')}
        description={t('roles.subtitle')}
        actions={
          canCreate && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> {t('roles.create')}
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
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v)
              table.setPage(1)
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('roles.all_types')}</SelectItem>
              <SelectItem value="system">{t('roles.system')}</SelectItem>
              <SelectItem value="custom">{t('roles.custom')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {roles.isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : roles.isError ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="mb-3 text-sm text-destructive">{apiMessage(roles.error)}</p>
            <Button variant="outline" onClick={() => void roles.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <>
            <Table containerClassName="h-[600px]">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('roles.name')}</TableHead>
                  <TableHead>{t('roles.code')}</TableHead>
                  <TableHead>{t('roles.prefix')}</TableHead>
                  <TableHead>{t('roles.type')}</TableHead>
                  <TableHead>{t('roles.permissions')}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center text-sm text-muted-foreground">
                      {t('roles.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  table.rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name_uz}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {r.code}
                      </TableCell>
                      <TableCell>{r.id_prefix}</TableCell>
                      <TableCell>
                        <Badge variant={r.is_system ? 'secondary' : 'outline'}>
                          {r.is_system ? t('roles.system') : t('roles.custom')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{r.permissions.length}</TableCell>
                      <TableCell className="text-right">
                        <Menu
                          align="end"
                          label={t('users.actions')}
                          trigger={
                            <span className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground">
                              <MoreHorizontal className="size-4" />
                            </span>
                          }
                        >
                          {(c) => (
                            <>
                              {canUpdate && (
                                <MenuItem
                                  onSelect={() => {
                                    setEditRole(r)
                                    c()
                                  }}
                                >
                                  {t('roles.edit')}
                                </MenuItem>
                              )}
                              {canPerms && (
                                <MenuItem
                                  onSelect={() => {
                                    setPermsRole(r)
                                    c()
                                  }}
                                >
                                  {t('roles.permissions')}
                                </MenuItem>
                              )}
                              {canDelete && !r.is_system && (
                                <MenuItem
                                  onSelect={() => {
                                    setToDelete(r)
                                    c()
                                  }}
                                >
                                  {t('common.delete')}
                                </MenuItem>
                              )}
                            </>
                          )}
                        </Menu>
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

      {createOpen && <RoleFormDialog key="create" open onClose={() => setCreateOpen(false)} />}
      {editRole && (
        <RoleFormDialog key={editRole.id} role={editRole} open onClose={() => setEditRole(null)} />
      )}
      {permsRole && (
        <RolePermissionsDialog
          key={permsRole.id}
          role={permsRole}
          open
          onClose={() => setPermsRole(null)}
        />
      )}

      <Dialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title={t('roles.delete_title')}
        footer={
          <>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmDelete()}
              disabled={del.isPending}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p className="py-2 text-sm text-muted-foreground">
          {t('roles.delete_confirm', { name: toDelete?.name_uz ?? '' })}
        </p>
      </Dialog>
    </div>
  )
}
