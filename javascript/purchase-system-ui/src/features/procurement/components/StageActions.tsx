import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Button } from '@/shared/components/ui/button'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { procurementApi } from '../api/procurement.api'
import type { PurchaseDetail } from '../types/procurement.types'

export type Mutate = (fn: () => Promise<unknown>, okKey: string) => void
const toTiyin = (soum: string) => Math.round((Number(soum) || 0) * 100)

export function StageActions({
  detail,
  mutate,
  busy,
}: {
  detail: PurchaseDetail
  mutate: Mutate
  busy: boolean
}) {
  const { t } = useTranslation()
  const id = detail.id
  const v = detail.version
  const stage = detail.current_stage_no

  const canReference = usePermission('purchases:update:reference_price')
  const canAllocate = usePermission('purchases:update:allocation')
  const canApprove = usePermission('purchases:approve')
  const canReturn = usePermission('purchases:return')
  const canContractPrice = usePermission('purchases:update:contract_price')
  const canPaymentTerm = usePermission('purchases:update:payment_term')
  const canDelivery = usePermission('purchases:update:delivery_date')
  const canGoods = usePermission('purchases:update:goods_status')
  const canReport = usePermission('purchases:update:report_status')
  const canExchange = usePermission('purchases:update:exchange')

  const [refPrice, setRefPrice] = useState('')
  const [alloc, setAlloc] = useState({ budget_code: '', max_price: '', financing: '' })
  const [overBudget, setOverBudget] = useState('')
  const [returnReason, setReturnReason] = useState('')
  const [contractPrice, setContractPrice] = useState('')
  const [contract, setContract] = useState({ resolution_date: '', payment_term_days: '' })
  const [deliveryDate, setDeliveryDate] = useState('')
  const [goods, setGoods] = useState({ compliant: 'true', comment: '' })
  const [report, setReport] = useState({
    report_status: 'fully_closed',
    commission: '',
    refund: '',
  })
  const [exchange, setExchange] = useState({ kind: 'deposit', amount: '' })
  const [completeComment, setCompleteComment] = useState('')

  if (detail.status === 'stopped' || detail.status === 'completed') return null

  return (
    <div className="space-y-5">
      {stage === 2 && (
        <>
          {canReference && (
            <Panel title={t('procurement.reference_price')}>
              <div className="flex items-end gap-2">
                <Field label={t('procurement.amount_soum')} className="flex-1">
                  <Input
                    type="number"
                    min="0"
                    value={refPrice}
                    onChange={(e) => setRefPrice(e.target.value)}
                  />
                </Field>
                <Button
                  disabled={!refPrice || busy}
                  onClick={() =>
                    mutate(
                      () => procurementApi.referencePrice(id, v, toTiyin(refPrice)),
                      'procurement.saved',
                    )
                  }
                >
                  {t('common.save')}
                </Button>
              </div>
            </Panel>
          )}
          {canAllocate && (
            <Panel title={t('procurement.allocation')}>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('procurement.budget_code')}>
                  <Input
                    value={alloc.budget_code}
                    onChange={(e) => setAlloc((a) => ({ ...a, budget_code: e.target.value }))}
                  />
                </Field>
                <Field label={t('procurement.max_price_soum')}>
                  <Input
                    type="number"
                    min="0"
                    value={alloc.max_price}
                    onChange={(e) => setAlloc((a) => ({ ...a, max_price: e.target.value }))}
                  />
                </Field>
              </div>
              <Button
                className="mt-2"
                disabled={!alloc.budget_code || !alloc.max_price || busy}
                onClick={() =>
                  mutate(
                    () =>
                      procurementApi.allocation(id, {
                        version: v,
                        budget_code: alloc.budget_code,
                        max_price_minor: toTiyin(alloc.max_price),
                        financing: alloc.financing || null,
                      }),
                    'procurement.saved',
                  )
                }
              >
                {t('common.save')}
              </Button>
            </Panel>
          )}
          {canApprove && (
            <Panel title={t('procurement.approve')}>
              <Field label={t('procurement.over_budget_comment')}>
                <Input value={overBudget} onChange={(e) => setOverBudget(e.target.value)} />
              </Field>
              <Button
                className="mt-2"
                disabled={busy}
                onClick={() =>
                  mutate(
                    () => procurementApi.approve(id, v, overBudget || null),
                    'procurement.approved',
                  )
                }
              >
                {t('procurement.approve')}
              </Button>
            </Panel>
          )}
          {canReturn && (
            <Panel title={t('procurement.return')}>
              <Field label={t('procurement.reason')}>
                <Input value={returnReason} onChange={(e) => setReturnReason(e.target.value)} />
              </Field>
              <Button
                variant="outline"
                className="mt-2"
                disabled={!returnReason || busy}
                onClick={() =>
                  mutate(
                    () => procurementApi.returnToXt(id, v, returnReason),
                    'procurement.returned',
                  )
                }
              >
                {t('procurement.return')}
              </Button>
            </Panel>
          )}
        </>
      )}

      {stage === 4 && canContractPrice && (
        <Panel title={t('procurement.contract_price')}>
          <div className="flex items-end gap-2">
            <Field label={t('procurement.amount_soum')} className="flex-1">
              <Input
                type="number"
                min="0"
                value={contractPrice}
                onChange={(e) => setContractPrice(e.target.value)}
              />
            </Field>
            <Button
              disabled={!contractPrice || busy}
              onClick={() =>
                mutate(
                  () => procurementApi.contractPrice(id, v, toTiyin(contractPrice)),
                  'procurement.saved',
                )
              }
            >
              {t('common.save')}
            </Button>
          </div>
        </Panel>
      )}

      {stage === 5 && canPaymentTerm && (
        <Panel title={t('procurement.contract')}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('procurement.resolution_date')}>
              <Input
                type="date"
                value={contract.resolution_date}
                onChange={(e) => setContract((c) => ({ ...c, resolution_date: e.target.value }))}
              />
            </Field>
            <Field label={t('procurement.payment_term_days')}>
              <Input
                type="number"
                min="0"
                value={contract.payment_term_days}
                onChange={(e) => setContract((c) => ({ ...c, payment_term_days: e.target.value }))}
              />
            </Field>
          </div>
          <Button
            className="mt-2"
            disabled={!contract.resolution_date || !contract.payment_term_days || busy}
            onClick={() =>
              mutate(
                () =>
                  procurementApi.contract(id, {
                    version: v,
                    resolution_date: contract.resolution_date,
                    payment_term_days: Number(contract.payment_term_days),
                  }),
                'procurement.saved',
              )
            }
          >
            {t('common.save')}
          </Button>
        </Panel>
      )}

      {stage === 7 && canDelivery && (
        <Panel title={t('procurement.delivery_date')}>
          <div className="flex items-end gap-2">
            <Field label={t('procurement.delivery_due_date')} className="flex-1">
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
              />
            </Field>
            <Button
              disabled={!deliveryDate || busy}
              onClick={() =>
                mutate(() => procurementApi.deliveryDate(id, v, deliveryDate), 'procurement.saved')
              }
            >
              {t('common.save')}
            </Button>
          </div>
        </Panel>
      )}

      {stage === 8 && canGoods && (
        <Panel title={t('procurement.goods_status')}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('procurement.compliant')}>
              <Select
                value={goods.compliant}
                onValueChange={(val) => setGoods((g) => ({ ...g, compliant: val }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">{t('common.yes')}</SelectItem>
                  <SelectItem value="false">{t('common.no')}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label={t('procurement.comment')}>
              <Input
                value={goods.comment}
                onChange={(e) => setGoods((g) => ({ ...g, comment: e.target.value }))}
              />
            </Field>
          </div>
          <Button
            className="mt-2"
            disabled={busy || (goods.compliant === 'false' && !goods.comment)}
            onClick={() =>
              mutate(
                () =>
                  procurementApi.goodsStatus(id, {
                    version: v,
                    compliant: goods.compliant === 'true',
                    comment: goods.comment || null,
                  }),
                'procurement.saved',
              )
            }
          >
            {t('common.save')}
          </Button>
        </Panel>
      )}

      {stage === 10 && canReport && (
        <Panel title={t('procurement.closure')}>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t('procurement.report_status')}>
              <Select
                value={report.report_status}
                onValueChange={(val) => setReport((r) => ({ ...r, report_status: val }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fully_closed">
                    {t('procurement.report_statuses.fully_closed')}
                  </SelectItem>
                  <SelectItem value="has_defects">
                    {t('procurement.report_statuses.has_defects')}
                  </SelectItem>
                  <SelectItem value="not_closed">
                    {t('procurement.report_statuses.not_closed')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label={t('procurement.commission_soum')}>
              <Input
                type="number"
                min="0"
                value={report.commission}
                onChange={(e) => setReport((r) => ({ ...r, commission: e.target.value }))}
              />
            </Field>
            <Field label={t('procurement.refund_soum')}>
              <Input
                type="number"
                min="0"
                value={report.refund}
                onChange={(e) => setReport((r) => ({ ...r, refund: e.target.value }))}
              />
            </Field>
          </div>
          <div className="mt-2 flex items-end gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                mutate(
                  () =>
                    procurementApi.reportStatus(id, {
                      version: v,
                      report_status: report.report_status,
                      commission_minor: report.commission ? toTiyin(report.commission) : null,
                      refund_minor: report.refund ? toTiyin(report.refund) : null,
                    }),
                  'procurement.saved',
                )
              }
            >
              {t('common.save')}
            </Button>
            <Field label={t('procurement.unbalanced_comment')} className="flex-1">
              <Input value={completeComment} onChange={(e) => setCompleteComment(e.target.value)} />
            </Field>
            <Button
              disabled={busy}
              onClick={() =>
                mutate(
                  () => procurementApi.complete(id, v, completeComment || null),
                  'procurement.completed',
                )
              }
            >
              {t('procurement.complete')}
            </Button>
          </div>
        </Panel>
      )}

      {canExchange && (
        <Panel title={t('procurement.exchange')}>
          <div className="flex items-end gap-2">
            <Field label={t('procurement.exchange_kind')}>
              <Select
                value={exchange.kind}
                onValueChange={(val) => setExchange((x) => ({ ...x, kind: val }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="deposit">{t('procurement.exchange_kinds.deposit')}</SelectItem>
                  <SelectItem value="payment">{t('procurement.exchange_kinds.payment')}</SelectItem>
                  <SelectItem value="commission">
                    {t('procurement.exchange_kinds.commission')}
                  </SelectItem>
                  <SelectItem value="refund">{t('procurement.exchange_kinds.refund')}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label={t('procurement.amount_soum')} className="flex-1">
              <Input
                type="number"
                min="0"
                value={exchange.amount}
                onChange={(e) => setExchange((x) => ({ ...x, amount: e.target.value }))}
              />
            </Field>
            <Button
              disabled={!exchange.amount || busy}
              onClick={() =>
                mutate(
                  () => procurementApi.exchange(id, v, exchange.kind, toTiyin(exchange.amount)),
                  'procurement.saved',
                )
              }
            >
              {t('procurement.record')}
            </Button>
          </div>
        </Panel>
      )}
    </div>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-border rounded-lg border p-4">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  )
}
