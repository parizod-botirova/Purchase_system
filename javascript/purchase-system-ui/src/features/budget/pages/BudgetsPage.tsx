import { useMemo, useState } from 'react'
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
import { Search } from '@/shared/components/widgets/Icons'
import { PageHeader } from '@/shared/components/widgets/PageHeader'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { TablePagination } from '@/shared/components/widgets/TablePagination'
import { useClientTable } from '@/shared/hooks/useClientTable'
import { apiMessage } from '@/shared/libs/apiError'
import { BudgetDetailDialog } from '../components/BudgetDetailDialog'
import { BudgetsTable } from '../components/BudgetsTable'
import { CapCodeDialog } from '../components/CapCodeDialog'
import { useBudgetYears, useBudgets } from '../queries/budget.queries'
import type { DepartmentBudget } from '../types/budget.types'

export function BudgetsPage() {
  const { t } = useTranslation()
  const canEdit = usePermission('budgets:update')
  const years = useBudgetYears()
  const [pickedYear, setPickedYear] = useState<number | null>(null)

  const yearList = useMemo(
    () => [...(years.data?.data ?? [])].sort((a, b) => b.year - a.year),
    [years.data],
  )
  const year = pickedYear ?? yearList[0]?.year ?? null
  const budgets = useBudgets(year)

  const [detailId, setDetailId] = useState<string | null>(null)
  const [editBudget, setEditBudget] = useState<DepartmentBudget | null>(null)

  const table = useClientTable(budgets.data?.data ?? [], (b) => [b.name_uz, b.budget_code])

  return (
    <div className="space-y-6">
      <PageHeader title={t('budget.title')} description={t('budget.subtitle')} />

      {years.isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : year == null ? (
        <p className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
          {t('budget.no_years')}
        </p>
      ) : (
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
            <Select value={String(year)} onValueChange={(v) => setPickedYear(Number(v))}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {yearList.map((y) => (
                  <SelectItem key={y.id} value={String(y.year)}>
                    {y.year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {budgets.isLoading ? (
            <div className="flex justify-center py-16">
              <Spinner />
            </div>
          ) : budgets.isError ? (
            <div className="rounded-lg border border-border p-8 text-center">
              <p className="mb-3 text-sm text-destructive">{apiMessage(budgets.error)}</p>
              <Button variant="outline" onClick={() => void budgets.refetch()}>
                {t('common.retry')}
              </Button>
            </div>
          ) : (
            <>
              <BudgetsTable
                budgets={table.rows}
                onOpen={(b) => setDetailId(b.department_id)}
                onEdit={(b) => setEditBudget(b)}
                canEdit={canEdit}
              />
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
      )}

      <BudgetDetailDialog departmentId={detailId} year={year ?? 0} onClose={() => setDetailId(null)} />
      <CapCodeDialog
        key={editBudget?.department_id}
        budget={editBudget}
        year={year ?? 0}
        onClose={() => setEditBudget(null)}
      />
    </div>
  )
}
