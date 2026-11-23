import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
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
import { PositionTypeDialog } from '../components/positions/PositionTypeDialog'
import { usePositionTypes } from '../queries/organization.queries'
import type { PositionType } from '../types/organization.types'

export function PositionTypesPage() {
  const { t } = useTranslation()
  const canManage = usePermission('positions:create')
  const q = usePositionTypes()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<PositionType | null>(null)

  const table = useClientTable(q.data?.data ?? [], (pt) => [pt.code, pt.name_uz])

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('position_types.title')}
        description={t('position_types.subtitle')}
        actions={
          canManage && (
            <Button
              onClick={() => {
                setEditing(null)
                setOpen(true)
              }}
            >
              <Plus /> {t('position_types.create')}
            </Button>
          )
        }
      />

      <div>
        <div className="mb-1 flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={table.search}
              onChange={(e) => table.setSearch(e.target.value)}
              placeholder={t('common.search')}
              className="w-64 pl-9"
            />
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
                  <TableHead>{t('position_types.code')}</TableHead>
                  <TableHead>{t('position_types.name')}</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-40 text-center text-sm text-muted-foreground">
                      {t('position_types.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  table.rows.map((pt) => (
                    <TableRow key={pt.id}>
                      <TableCell className="font-mono text-xs">{pt.code}</TableCell>
                      <TableCell>{pt.name_uz}</TableCell>
                      <TableCell className="text-right">
                        {canManage && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditing(pt)
                              setOpen(true)
                            }}
                          >
                            {t('common.edit')}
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

      <PositionTypeDialog open={open} onClose={() => setOpen(false)} positionType={editing} />
    </div>
  )
}
