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
import { SortHeader } from '@/shared/components/widgets/SortHeader'
import type { UserListItem } from '../../types/identity.types'
import type { UserSort } from '../../queries/users.queries'
import { UserRowActions } from './UserRowActions'

export function UsersTable({
  users,
  sort,
  order,
  onSort,
}: {
  users: UserListItem[]
  sort: UserSort
  order: 'asc' | 'desc'
  onSort: (field: UserSort) => void
}) {
  const { t } = useTranslation()
  const fmtDate = (iso: string) =>
    new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Asia/Tashkent',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso))

  return (
    <Table containerClassName="h-[600px]">
      <TableHeader>
        <TableRow>
          <TableHead>
            <SortHeader
              label={t('users.number')}
              field="number"
              sort={sort}
              order={order}
              onSort={onSort}
            />
          </TableHead>
          <TableHead>{t('users.name')}</TableHead>
          <TableHead>
            <SortHeader
              label={t('users.status')}
              field="status"
              sort={sort}
              order={order}
              onSort={onSort}
            />
          </TableHead>
          <TableHead>{t('users.roles')}</TableHead>
          <TableHead>
            <SortHeader
              label={t('users.created')}
              field="created_at"
              sort={sort}
              order={order}
              onSort={onSort}
            />
          </TableHead>
          <TableHead className="w-12" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((u) => (
          <TableRow key={u.id}>
            <TableCell className="font-medium">{u.number}</TableCell>
            <TableCell>
              {u.profile ? `${u.profile.last_name} ${u.profile.first_name}` : '—'}
            </TableCell>
            <TableCell>
              <Badge variant={u.status === 'active' ? 'success' : 'secondary'}>
                {t(`users.status_${u.status}`)}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground">
              {u.roles.map((r) => r.name_uz).join(', ') || '—'}
            </TableCell>
            <TableCell className="text-muted-foreground">{fmtDate(u.created_at)}</TableCell>
            <TableCell className="text-right">
              <UserRowActions user={u} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
