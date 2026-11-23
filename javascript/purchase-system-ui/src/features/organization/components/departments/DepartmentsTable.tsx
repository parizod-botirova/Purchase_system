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
import { SortHeader } from '@/shared/components/widgets/SortHeader'
import type { Department, DeptSort } from '../../types/organization.types'

interface Props {
  departments: Department[]
  onOpen: (slug: string) => void
  onEdit: (d: Department) => void
  canEdit: boolean
  sort: DeptSort
  order: 'asc' | 'desc'
  onSort: (field: DeptSort) => void
}

export function DepartmentsTable({ departments, onOpen, onEdit, canEdit, sort, order, onSort }: Props) {
  const { t } = useTranslation()
  return (
    <Table containerClassName="h-[600px]">
      <TableHeader>
        <TableRow>
          <TableHead>
            <SortHeader label={t('departments.name')} field="name_uz" sort={sort} order={order} onSort={onSort} />
          </TableHead>
          <TableHead>
            <SortHeader label={t('departments.slug')} field="slug" sort={sort} order={order} onSort={onSort} />
          </TableHead>
          <TableHead>{t('departments.status')}</TableHead>
          <TableHead className="w-24" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {departments.map((d) => (
          <TableRow key={d.id}>
            <TableCell className="font-medium">
              <button
                type="button"
                className="text-left hover:underline"
                onClick={() => onOpen(d.slug)}
              >
                {d.name_uz}
              </button>
            </TableCell>
            <TableCell className="font-mono text-xs text-muted-foreground">
              {d.slug}
            </TableCell>
            <TableCell>
              <Badge variant={d.is_active ? 'success' : 'secondary'}>
                {t(`departments.${d.is_active ? 'active' : 'inactive'}`)}
              </Badge>
            </TableCell>
            <TableCell className="text-right">
              {canEdit && (
                <Button variant="outline" size="sm" onClick={() => onEdit(d)}>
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
