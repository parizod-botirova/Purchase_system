import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { apiMessage } from '@/shared/libs/apiError'
import { formatMoneyTiyin } from '@/shared/libs/format'
import {
  useApprovePlanPosition,
  useCancelPlanPosition,
  usePlanPosition,
  usePlanYears,
} from '../queries/planning.queries'
import type { PlanItem } from '../types/planning.types'
import { DecisionHistory, OverdueItemActions } from './OverdueDecisionPanel'

interface Props {
  id: string | null
  onClose: () => void
}

export function PlanPositionCardDialog({ id, onClose }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog open={Boolean(id)} onClose={onClose} title={t('planning.position')}>
      {id && <Card key={id} id={id} onClose={onClose} />}
    </Dialog>
  )
}

function Card({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation()
  const q = usePlanPosition(id)
  const years = usePlanYears()
  const canEdit = usePermission('plan:update')
  const canApprove = usePermission('plan:approve')
  const cancel = useCancelPlanPosition()
  const approve = useApprovePlanPosition()
  const [reason, setReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)

  if (q.isLoading || !q.data)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    )
  const p = q.data.data
  const planYear = years.data?.data.find((y) => y.id === p.plan_year_id)?.year ?? 0
  const items = p.items ?? []
  const overdueItems = items.filter((it) => it.overdue)

  async function doCancel() {
    if (!reason.trim()) return
    try {
      await cancel.mutateAsync({ id, reason: reason.trim() })
      toast.success(t('planning.position_cancelled'))
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  async function doApprove() {
    try {
      await approve.mutateAsync(id)
      toast.success(t('planning.position_approved'))
      onClose()
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <div className="space-y-4 pb-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm">{p.number}</span>
        <Badge
          variant={
            p.status === 'approved'
              ? 'success'
              : p.status === 'cancelled'
                ? 'destructive'
                : 'secondary'
          }
        >
          {t(`planning.statuses.${p.status}`)}
        </Badge>
      </div>
      <p className="text-base font-medium">{p.name_uz}</p>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-muted-foreground text-xs">{t('planning.department')}</p>
          <p>{p.department_name_uz ?? p.department_id}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">{t('planning.estimated')}</p>
          <p className="tabular-nums">{formatMoneyTiyin(Number(p.estimated_amount_minor))}</p>
        </div>
        {p.quantity && (
          <div>
            <p className="text-muted-foreground text-xs">{t('planning.quantity')}</p>
            <p>{p.quantity}</p>
          </div>
        )}
      </div>
      <div className="border-border overflow-hidden rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs">
            <tr>
              <th className="px-3 py-2 font-semibold">{t('planning.sub_id')}</th>
              <th className="px-3 py-2 text-right font-semibold">{t('planning.planned_price')}</th>
              <th className="px-3 py-2 font-semibold">{t('planning.quarter')}</th>
              <th className="px-3 py-2 font-semibold">{t('planning.status')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr
                key={it.id ?? it.quarter}
                className={
                  it.status === 'cancelled'
                    ? 'border-border text-muted-foreground border-t line-through'
                    : 'border-border border-t'
                }
              >
                <td className="px-3 py-2 font-mono text-xs">{it.number ?? '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {formatMoneyTiyin(Number(it.planned_amount_minor), false)}
                </td>
                <td className="px-3 py-2">{t('planning.quarter_n', { n: it.quarter })}</td>
                <td className="px-3 py-2">
                  <ItemState item={it} onClose={onClose} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted-foreground text-xs">{t('planning.sub_id_hint')}</p>

      {overdueItems.length > 0 && (
        <div className="border-destructive/40 space-y-3 rounded-md border p-3">
          <p className="text-destructive text-sm font-semibold">
            {t('plan_decision.overdue_title', { count: overdueItems.length })}
          </p>
          <p className="text-muted-foreground text-xs">{t('plan_decision.overdue_hint')}</p>
          {overdueItems.map((it) => (
            <div key={it.id} className="space-y-2">
              <p className="text-sm">
                <span className="font-mono text-xs">{it.number}</span> ·{' '}
                {t('planning.quarter_n', { n: it.quarter })} ·{' '}
                <span className="tabular-nums">
                  {formatMoneyTiyin(Number(it.planned_amount_minor), false)}
                </span>
              </p>
              <OverdueItemActions
                item={it}
                planYear={planYear}
                takenQuarters={items
                  .filter((o) => o.id !== it.id && o.status !== 'cancelled')
                  .map((o) => o.quarter)}
              />
            </div>
          ))}
        </div>
      )}

      <DecisionHistory decisions={p.decisions ?? []} />

      {p.status === 'draft' && (
        <div className="border-border space-y-3 border-t pt-3">
          {canApprove && p.added_after_approval && (
            <Button
              className="w-full"
              onClick={() => void doApprove()}
              disabled={approve.isPending}
            >
              {t('planning.approve_late')}
            </Button>
          )}
          {canEdit && !showCancel && (
            <Button variant="outline" className="w-full" onClick={() => setShowCancel(true)}>
              {t('planning.cancel_position')}
            </Button>
          )}
          {canEdit && showCancel && (
            <div className="space-y-2">
              <Field label={t('planning.cancel_reason')}>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
              <Button
                variant="outline"
                className="text-destructive w-full"
                onClick={() => void doCancel()}
                disabled={cancel.isPending || !reason.trim()}
              >
                {t('planning.confirm_cancel')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** The item's state: its purchase, cancelled, overdue (waiting for a decision), late start
 * allowed, or not bought yet. */
function ItemState({ item, onClose }: { item: PlanItem; onClose: () => void }) {
  const { t } = useTranslation()
  if (item.purchase_number)
    return (
      <Link
        to={`/purchases/${item.purchase_number}`}
        onClick={onClose}
        className="text-primary text-xs font-medium hover:underline"
      >
        {t('planning.bought')} · {item.purchase_number}
      </Link>
    )
  if (item.status === 'cancelled')
    return <Badge variant="secondary">{t('plan_decision.item_cancelled')}</Badge>
  if (item.overdue)
    return (
      <Badge variant="destructive">
        {item.pending_decision_id ? t('plan_decision.pending_short') : t('plan_decision.overdue')}
      </Badge>
    )
  if (item.late_allowed)
    return <Badge variant="warning">{t('plan_decision.late_allowed')}</Badge>
  return <span className="text-muted-foreground text-xs">{t('planning.not_bought')}</span>
}
