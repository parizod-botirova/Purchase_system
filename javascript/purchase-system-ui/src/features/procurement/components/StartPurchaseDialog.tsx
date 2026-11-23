import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { PlanPosition } from '@/features/planning/types/planning.types'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { api } from '@/shared/libs/api'
import { apiMessage } from '@/shared/libs/apiError'
import { formatMoneyTiyin } from '@/shared/libs/format'
import { procurementApi } from '../api/procurement.api'
import type { PurchaseMethod } from '../types/procurement.types'

export function StartPurchaseDialog({
  open,
  onClose,
  onStarted,
}: {
  open: boolean
  onClose: () => void
  onStarted: (number: string) => void
}) {
  const { t } = useTranslation()
  const [positionId, setPositionId] = useState('')
  const [planItemId, setPlanItemId] = useState('')
  const [method, setMethod] = useState<PurchaseMethod>('e_shop')
  const [busy, setBusy] = useState(false)

  const positions = useQuery({
    queryKey: ['approved-positions'],
    queryFn: () => api.get<PlanPosition[]>('/plan-positions?status=approved&limit=100'),
    enabled: open,
  })
  const card = useQuery({
    queryKey: ['approved-position', positionId],
    queryFn: () => api.get<PlanPosition>(`/plan-positions/${positionId}`),
    enabled: Boolean(positionId),
  })

  async function start() {
    if (!planItemId) return
    setBusy(true)
    try {
      const res = await procurementApi.start(planItemId, method)
      toast.success(t('procurement.started'))
      onStarted(res.data.number)
    } catch (e) {
      toast.error(apiMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={t('procurement.start')}>
      <div className="space-y-4 pb-2">
        <Field label={t('procurement.plan_position')}>
          <Select
            value={positionId || undefined}
            onValueChange={(v) => {
              setPositionId(v)
              setPlanItemId('')
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {positions.data?.data.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.number} · {p.name_uz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {positionId && (
          <Field label={t('procurement.plan_item')}>
            {card.isLoading ? (
              <Spinner />
            ) : (
              <Select value={planItemId || undefined} onValueChange={(v) => setPlanItemId(v)}>
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {card.data?.data.items
                    ?.filter((it) => Boolean(it.id))
                    .map((it) => (
                      <SelectItem key={it.id} value={it.id ?? ''}>
                        {t('procurement.quarter_n', { n: it.quarter })} ·{' '}
                        {formatMoneyTiyin(Number(it.planned_amount_minor))}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
          </Field>
        )}

        <Field label={t('procurement.method_label')}>
          <Select value={method} onValueChange={(v) => setMethod(v as PurchaseMethod)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="e_shop">{t('procurement.methods.e_shop')}</SelectItem>
              <SelectItem value="auction">{t('procurement.methods.auction')}</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button disabled={!planItemId || busy} onClick={() => void start()}>
            {t('procurement.start')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
