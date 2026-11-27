import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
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
import { Paperclip } from '@/shared/components/widgets/Icons'
import { SortHeader } from '@/shared/components/widgets/SortHeader'
import { formatMoneyTiyin } from '@/shared/libs/format'
import type { PlanPosition, PlanPositionStatus, PlanSort } from '../types/planning.types'

const STATUS_VARIANT: Record<PlanPositionStatus, 'secondary' | 'success' | 'destructive'> = {
  draft: 'secondary',
  approved: 'success',
  cancelled: 'destructive',
}

const ROMAN = ['', 'I', 'II', 'III', 'IV']

interface Props {
  positions: PlanPosition[]
  deptName: (id: string) => string
  onOpen: (p: PlanPosition) => void
  onEdit: (p: PlanPosition) => void
  canEdit: boolean
  /** "Rejaga yangi kiritilgan" tab: no Reja ID and no planned price (process doc §2.2). */
  unplanned: boolean
  sort: PlanSort
  order: 'asc' | 'desc'
  onSort: (field: PlanSort) => void
}

/** Reja grafigi table, Figma columns: Reja ID, what, department, planned price, quarter,
 * linked purchase, status. */
export function PlanPositionsTable({
  positions,
  deptName,
  onOpen,
  onEdit,
  canEdit,
  unplanned,
  sort,
  order,
  onSort,
}: Props) {
  const { t } = useTranslation()
  return (
    <Table containerClassName="max-h-[640px]">
      <TableHeader>
        <TableRow>
          <TableHead>
            <SortHeader
              label={t('planning.plan_id')}
              field="number"
              sort={sort}
              order={order}
              onSort={onSort}
            />
          </TableHead>
          <TableHead>{t('planning.what')}</TableHead>
          <TableHead>{t('planning.department')}</TableHead>
          <TableHead className="text-right">{t('planning.planned_price')}</TableHead>
          <TableHead>{t('planning.quarter')}</TableHead>
          <TableHead>{t('planning.linked')}</TableHead>
          <TableHead>
            <SortHeader
              label={t('planning.status')}
              field="status"
              sort={sort}
              order={order}
              onSort={onSort}
            />
          </TableHead>
          <TableHead className="w-20" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {positions.map((p) => (
          <TableRow key={p.id} className="cursor-pointer" onClick={() => onOpen(p)}>
            <TableCell className="font-mono text-xs whitespace-nowrap">
              {unplanned ? '—' : p.number}
            </TableCell>
            <TableCell className="font-medium">{p.name_uz}</TableCell>
            <TableCell>{p.department_name_uz ?? deptName(p.department_id)}</TableCell>
            <TableCell className="text-right whitespace-nowrap tabular-nums">
              {unplanned ? '—' : formatMoneyTiyin(Number(p.estimated_amount_minor), false)}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {(p.quarters ?? []).map((q) => ROMAN[q] ?? q).join(', ') || '—'}
            </TableCell>
            <TableCell onClick={(e) => e.stopPropagation()}>
              {p.linked_purchase_number ? (
                <Link
                  to={`/purchases/${p.linked_purchase_number}`}
                  className="text-primary inline-flex items-center gap-1 hover:underline"
                >
                  <Paperclip className="size-3.5" />
                  {p.linked_purchase_number}
                  {(p.linked_purchases ?? 0) > 1 && (
                    <span className="text-muted-foreground text-xs">
                      +{(p.linked_purchases ?? 1) - 1}
                    </span>
                  )}
                </Link>
              ) : (
                <span className="text-muted-foreground">{t('planning.not_linked')}</span>
              )}
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap items-center gap-1">
                <Badge variant={STATUS_VARIANT[p.status]}>{t(`planning.statuses.${p.status}`)}</Badge>
                {(p.overdue_items ?? 0) > 0 && (
                  <Badge variant="destructive">
                    {(p.pending_decisions ?? 0) > 0
                      ? t('plan_decision.pending_short')
                      : t('plan_decision.overdue')}
                  </Badge>
                )}
              </div>
            </TableCell>
            <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
              {canEdit && p.status === 'draft' && (
                <Button variant="outline" size="sm" onClick={() => onEdit(p)}>
                  {t('common.edit')}
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
