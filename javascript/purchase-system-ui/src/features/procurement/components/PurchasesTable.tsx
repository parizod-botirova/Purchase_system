import { useTranslation } from 'react-i18next'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { SortHeader } from '@/shared/components/widgets/SortHeader'
import { cn } from '@/shared/libs/utils'
import type { ColumnDef } from '../list/columns'
import type { PurchaseListItem, PurchaseSort } from '../types/procurement.types'

/** Purchase list ("Ish jarayoni"): renders whichever columns the viewer has switched on.
 * Overdue rows are tinted red, as in Figma. */
export function PurchasesTable({
  rows,
  columns,
  onOpen,
  sort,
  order,
  onSort,
}: {
  rows: PurchaseListItem[]
  columns: ColumnDef[]
  onOpen: (p: PurchaseListItem) => void
  sort: PurchaseSort
  order: 'asc' | 'desc'
  onSort: (field: PurchaseSort) => void
}) {
  const { t } = useTranslation()
  return (
    <Table containerClassName="max-h-[640px]">
      <TableHeader>
        <TableRow>
          {columns.map((c) => (
            <TableHead key={c.id} className="text-xs">
              {c.sort ? (
                <SortHeader
                  label={c.label}
                  field={c.sort}
                  sort={sort}
                  order={order}
                  onSort={onSort}
                />
              ) : (
                c.label
              )}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow>
            <TableCell
              colSpan={columns.length}
              className="text-muted-foreground h-40 text-center text-sm"
            >
              {t('procurement.empty')}
            </TableCell>
          </TableRow>
        )}
        {rows.map((p) => (
          <TableRow key={p.id} className="cursor-pointer" onClick={() => onOpen(p)}>
            {columns.map((c) => (
              <TableCell
                key={c.id}
                className={cn(
                  'text-sm',
                  c.className,
                  p.overdue && c.id !== 'stage' && 'text-destructive',
                )}
              >
                {c.render(p)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
