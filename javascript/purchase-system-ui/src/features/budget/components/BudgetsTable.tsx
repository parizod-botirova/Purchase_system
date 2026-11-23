import { useTranslation } from 'react-i18next'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { formatMoneyTiyin } from '@/shared/libs/format'
import type { DepartmentBudget } from '../types/budget.types'
import { UtilizationBar } from './UtilizationBar'

interface Props {
  budgets: DepartmentBudget[]
  onOpen: (b: DepartmentBudget) => void
  onEdit: (b: DepartmentBudget) => void
  canEdit: boolean
}

export function BudgetsTable({ budgets, onOpen, onEdit, canEdit }: Props) {
  const { t } = useTranslation()
  return (
    <Table containerClassName="h-[600px]">
      <TableHeader>
        <TableRow>
          <TableHead>{t('budget.department')}</TableHead>
          <TableHead className="text-right">{t('budget.allocated')}</TableHead>
          <TableHead className="text-right">{t('budget.cap')}</TableHead>
          <TableHead>{t('budget.utilization')}</TableHead>
          <TableHead>{t('budget.code')}</TableHead>
          <TableHead className="w-20" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {budgets.length === 0 && (
          <TableRow>
            <TableCell colSpan={6} className="h-40 text-center text-sm text-muted-foreground">
              {t('budget.no_departments')}
            </TableCell>
          </TableRow>
        )}
        {budgets.map((b) => {
          const allocated = Number(b.allocated_amount_minor)
          const cap = b.cap_amount_minor == null ? null : Number(b.cap_amount_minor)
          return (
            <TableRow key={b.department_id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="font-medium hover:underline"
                    onClick={() => onOpen(b)}
                  >
                    {b.name_uz}
                  </button>
                  {b.over_cap && <Badge variant="destructive">{t('budget.over_cap')}</Badge>}
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoneyTiyin(allocated)}
              </TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">
                {cap == null ? '—' : formatMoneyTiyin(cap)}
              </TableCell>
              <TableCell>
                <UtilizationBar allocated={allocated} cap={cap} overCap={b.over_cap} />
              </TableCell>
              <TableCell className="font-mono text-xs">{b.budget_code ?? '—'}</TableCell>
              <TableCell className="text-right">
                {canEdit && (
                  <Button variant="outline" size="sm" onClick={() => onEdit(b)}>
                    {t('common.edit')}
                  </Button>
                )}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
