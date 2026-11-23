import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { useDepartment } from '../../queries/organization.queries'
import { PositionFormDialog } from './PositionFormDialog'

interface Props {
  slug: string | null
  onClose: () => void
}

export function DepartmentCardDialog({ slug, onClose }: Props) {
  const { t } = useTranslation()
  const q = useDepartment(slug)
  const canManage = usePermission('positions:create')
  const [addOpen, setAddOpen] = useState(false)
  const card = q.data?.data

  return (
    <Dialog
      open={Boolean(slug)}
      onClose={onClose}
      title={card?.name_uz ?? t('departments.title')}
      description={card?.slug}
    >
      {q.isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : q.isError ? (
        <p className="py-6 text-center text-sm text-destructive">{apiMessage(q.error)}</p>
      ) : card ? (
        <div className="space-y-4 pb-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{t('positions.title')}</h3>
            {canManage && card.is_active && (
              <Button size="sm" onClick={() => setAddOpen(true)}>
                {t('positions.create')}
              </Button>
            )}
          </div>
          {card.positions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('positions.empty')}</p>
          ) : (
            <ul className="space-y-2">
              {card.positions.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    {p.name_uz}
                    {p.is_head && <Badge variant="secondary">{t('positions.head')}</Badge>}
                    {!p.is_active && <Badge variant="outline">{t('departments.inactive')}</Badge>}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {p.holders?.length ? p.holders.map((h) => h.number).join(', ') : '—'}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <PositionFormDialog open={addOpen} onClose={() => setAddOpen(false)} departmentId={card.id} />
        </div>
      ) : null}
    </Dialog>
  )
}
