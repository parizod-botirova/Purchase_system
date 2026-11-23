import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { RaiseIssueDialog } from '@/features/issue/components/RaiseIssueDialog'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { ChevronLeft } from '@/shared/components/widgets/Icons'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { formatDate, formatMoneyTiyin } from '@/shared/libs/format'
import { procurementApi } from '../api/procurement.api'
import { CheckpointList } from '../components/CheckpointList'
import { CommentThread } from '../components/CommentThread'
import { DocumentList } from '../components/DocumentList'
import { PurchaseTimeline } from '../components/PurchaseTimeline'
import { StageActions, type Mutate } from '../components/StageActions'
import { PURCHASES_KEY, usePurchase } from '../queries/procurement.queries'
import type { PurchaseStatus } from '../types/procurement.types'

const STATUS_VARIANT: Record<PurchaseStatus, 'success' | 'warning' | 'destructive' | 'secondary'> =
  {
    active: 'success',
    returned: 'warning',
    stopped: 'destructive',
    completed: 'secondary',
  }

const money = (v: number | string | null | undefined) =>
  v === null || v === undefined ? '—' : formatMoneyTiyin(Number(v))

export function PurchaseDetailPageLegacy() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { number } = useParams<{ number: string }>()
  const q = usePurchase(number)
  const [busy, setBusy] = useState(false)
  const [stopReason, setStopReason] = useState('')
  const [repeatReason, setRepeatReason] = useState('')
  const [raiseOpen, setRaiseOpen] = useState(false)

  const canComment = usePermission('purchases:comment')
  const canUpload = usePermission('documents:upload')
  const canStop = usePermission('purchases:stop')
  const canRepeat = usePermission('purchases:repeat_trade')
  const canRaiseIssue = usePermission('issues:create')
  const markRef = usePermission('checkpoints:mark:references_submitted')
  const markDeposit = usePermission('checkpoints:mark:deposit_sent')
  const markLegal = usePermission('checkpoints:mark:legal_review')
  const markGoods = usePermission('checkpoints:mark:goods_arrived')
  const canMark = markRef || markDeposit || markLegal || markGoods

  const mutate: Mutate = (fn, okKey) => {
    setBusy(true)
    void fn()
      .then(() => {
        toast.success(t(okKey))
        void qc.invalidateQueries({ queryKey: [...PURCHASES_KEY, 'detail', number] })
        void qc.invalidateQueries({ queryKey: [...PURCHASES_KEY, 'list'] })
      })
      .catch((e: unknown) => toast.error(apiMessage(e)))
      .finally(() => setBusy(false))
  }

  if (q.isLoading)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    )
  if (q.isError || !q.data) {
    return (
      <div className="border-border space-y-3 rounded-lg border p-8 text-center">
        <p className="text-destructive text-sm">{apiMessage(q.error)}</p>
        <Button variant="outline" onClick={() => navigate('/procurement')}>
          {t('common.back')}
        </Button>
      </div>
    )
  }

  const d = q.data.data
  const v = d.version

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/procurement')}>
          <ChevronLeft className="size-4" /> {t('common.back')}
        </Button>
        <h1 className="text-2xl font-bold">{d.number}</h1>
        <Badge variant={STATUS_VARIANT[d.status]}>{t(`procurement.statuses.${d.status}`)}</Badge>
        <Badge variant="secondary">{t(`procurement.methods.${d.method}`)}</Badge>
        {d.overall_due_on && (
          <span
            className={`text-sm ${d.overdue ? 'text-destructive font-medium' : 'text-muted-foreground'}`}
          >
            {t('procurement.deadline')}: {formatDate(d.overall_due_on)}
          </span>
        )}
        {canRaiseIssue && d.status !== 'completed' && d.status !== 'stopped' && (
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => setRaiseOpen(true)}
          >
            {t('issue.raise')}
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="border-border rounded-lg border p-4">
            <h2 className="mb-3 text-lg font-semibold">{t('procurement.timeline')}</h2>
            <PurchaseTimeline stages={d.stages} />
          </section>

          {(d.status === 'active' || d.status === 'returned') && (
            <StageActions detail={d} mutate={mutate} busy={busy} />
          )}

          {(canStop || canRepeat) && d.status !== 'completed' && d.status !== 'stopped' && (
            <section className="border-destructive/40 rounded-lg border p-4">
              <h2 className="text-destructive mb-3 text-sm font-semibold">
                {t('procurement.danger_zone')}
              </h2>
              <div className="space-y-3">
                {canStop && (
                  <div className="flex items-end gap-2">
                    <Field label={t('procurement.stop_reason')} className="flex-1">
                      <Input value={stopReason} onChange={(e) => setStopReason(e.target.value)} />
                    </Field>
                    <Button
                      variant="destructive"
                      disabled={!stopReason || busy}
                      onClick={() =>
                        mutate(
                          () => procurementApi.stop(d.id, v, stopReason),
                          'procurement.stopped',
                        )
                      }
                    >
                      {t('procurement.stop')}
                    </Button>
                  </div>
                )}
                {canRepeat && d.current_stage_no >= 3 && d.current_stage_no <= 5 && (
                  <div className="flex items-end gap-2">
                    <Field label={t('procurement.repeat_reason')} className="flex-1">
                      <Input
                        value={repeatReason}
                        onChange={(e) => setRepeatReason(e.target.value)}
                      />
                    </Field>
                    <Button
                      variant="outline"
                      disabled={!repeatReason || busy}
                      onClick={() =>
                        mutate(
                          () => procurementApi.repeatTrade(d.id, v, repeatReason),
                          'procurement.repeated',
                        )
                      }
                    >
                      {t('procurement.repeat_trade')}
                    </Button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section className="border-border rounded-lg border p-4 text-sm">
            <h2 className="mb-3 text-lg font-semibold">{t('procurement.summary')}</h2>
            <dl className="space-y-1.5">
              <Row
                label={t('procurement.reference_price')}
                value={money(d.allocation?.reference_price_minor)}
              />
              <Row
                label={t('procurement.max_price')}
                value={money(d.allocation?.max_price_minor)}
              />
              <Row label={t('procurement.budget_code')} value={d.allocation?.budget_code ?? '—'} />
              <Row
                label={t('procurement.contract_price')}
                value={money(d.contract?.contract_price_minor)}
              />
              {d.delivery?.delivery_due_date && (
                <Row
                  label={t('procurement.delivery_due_date')}
                  value={formatDate(d.delivery.delivery_due_date)}
                />
              )}
            </dl>
            {d.exchange.length > 0 && (
              <div className="border-border mt-3 border-t pt-3">
                <p className="text-muted-foreground mb-1 text-xs font-medium">
                  {t('procurement.exchange')}
                </p>
                <ul className="space-y-1">
                  {d.exchange.map((x) => (
                    <li key={x.id} className="flex justify-between">
                      <span>{t(`procurement.exchange_kinds.${x.kind}`)}</span>
                      <span>{money(x.amount_minor)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="border-border rounded-lg border p-4">
            <h2 className="mb-3 text-lg font-semibold">{t('procurement.checkpoints')}</h2>
            <CheckpointList
              checkpoints={d.checkpoints.filter((c) => c.trade_attempt === d.trade_attempt)}
              canMark={canMark && (d.status === 'active' || d.status === 'returned')}
              busy={busy}
              onMark={(code) =>
                mutate(() => procurementApi.mark(d.id, v, code), 'procurement.checkpoint_marked')
              }
            />
          </section>

          <section className="border-border rounded-lg border p-4">
            <h2 className="mb-3 text-lg font-semibold">{t('procurement.documents')}</h2>
            <DocumentList
              documents={d.documents}
              canUpload={canUpload}
              busy={busy}
              onAttach={(kind, fileId) =>
                mutate(
                  () => procurementApi.document(d.id, kind, fileId),
                  'procurement.document_attached',
                )
              }
            />
          </section>

          <section className="border-border rounded-lg border p-4">
            <h2 className="mb-3 text-lg font-semibold">{t('procurement.comments')}</h2>
            <CommentThread
              comments={d.comments}
              canComment={canComment}
              busy={busy}
              onAdd={(body) =>
                mutate(() => procurementApi.comment(d.id, body), 'procurement.comment_added')
              }
            />
          </section>
        </div>
      </div>
      <RaiseIssueDialog purchaseId={d.id} open={raiseOpen} onClose={() => setRaiseOpen(false)} />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  )
}
