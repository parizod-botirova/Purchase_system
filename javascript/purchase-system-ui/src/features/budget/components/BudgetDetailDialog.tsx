import { useTranslation } from 'react-i18next'
import { Dialog } from '@/shared/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { formatMoneyTiyin } from '@/shared/libs/format'
import { useBudgetDetail } from '../queries/budget.queries'

interface Props {
  departmentId: string | null
  year: number
  onClose: () => void
}

export function BudgetDetailDialog({ departmentId, year, onClose }: Props) {
  const { t } = useTranslation()
  const q = useBudgetDetail(departmentId, departmentId ? year : null)
  const detail = q.data?.data

  return (
    <Dialog open={departmentId != null} onClose={onClose} title={t('budget.breakdown_title')}>
      {q.isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : q.isError ? (
        <p className="py-6 text-sm text-destructive">{apiMessage(q.error)}</p>
      ) : detail ? (
        <div className="space-y-4 pb-2">
          <div className="flex items-center justify-between rounded-md bg-muted px-4 py-3">
            <span className="font-medium">{detail.name_uz}</span>
            <span className="font-semibold tabular-nums">
              {formatMoneyTiyin(Number(detail.allocated_amount_minor))}
            </span>
          </div>
          {detail.positions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t('budget.no_positions')}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('budget.pos_number')}</TableHead>
                  <TableHead>{t('budget.pos_subject')}</TableHead>
                  <TableHead className="text-right">{t('budget.pos_amount')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.positions.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.number}</TableCell>
                    <TableCell>{p.name_uz}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoneyTiyin(Number(p.estimated_amount_minor))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      ) : null}
    </Dialog>
  )
}
