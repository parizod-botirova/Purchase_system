import { useTranslation } from 'react-i18next'
import { Badge } from '@/shared/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { formatMoneyTiyin } from '@/shared/libs/format'
import type { DepartmentSpend } from '../types/reporting.types'

function localized(row: DepartmentSpend, lng: string): string {
  if (lng.startsWith('ru') && row.name_ru) return row.name_ru
  if (lng.startsWith('en') && row.name_en) return row.name_en
  return row.name_uz
}

export function DepartmentSpendTable({ rows }: { rows: DepartmentSpend[] }) {
  const { t, i18n } = useTranslation()
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('reporting.department')}</TableHead>
          <TableHead className="text-right">{t('reporting.planned')}</TableHead>
          <TableHead className="text-right">{t('reporting.cap')}</TableHead>
          <TableHead className="text-right">{t('reporting.committed')}</TableHead>
          <TableHead className="text-right">{t('reporting.spent')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => {
          const cap = r.cap_amount_minor == null ? null : Number(r.cap_amount_minor)
          const committed = Number(r.committed_amount_minor)
          const overCap = cap != null && committed > cap
          return (
            <TableRow key={r.department_id}>
              <TableCell className="font-medium">
                {localized(r, i18n.language)}
                {r.budget_code && (
                  <span className="text-muted-foreground ml-2 text-xs">{r.budget_code}</span>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoneyTiyin(Number(r.planned_amount_minor), false)}
              </TableCell>
              <TableCell className="text-muted-foreground text-right tabular-nums">
                {cap == null ? '—' : formatMoneyTiyin(cap, false)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoneyTiyin(committed, false)}
                {overCap && (
                  <Badge variant="destructive" className="ml-2">
                    {t('reporting.over_cap')}
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoneyTiyin(Number(r.spent_amount_minor), false)}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
