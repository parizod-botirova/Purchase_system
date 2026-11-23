import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Button } from '@/shared/components/ui/button'
import { Checkbox } from '@/shared/components/ui/checkbox'
import { Input } from '@/shared/components/ui/input'
import { Download } from '@/shared/components/widgets/Icons'
import { formatDate } from '@/shared/libs/format'
import { cn } from '@/shared/libs/utils'
import { procurementApi } from '../api/procurement.api'
import type { PurchaseDetail } from '../types/procurement.types'
import { daysBetween, money, tickedMap, toTiyin, uploadFile } from './helpers'

/** Runs one action (or a sequence) against the API, then refreshes the purchase. */
export type Act = (
  fn: (version: () => Promise<number>) => Promise<unknown>,
  okKey: string,
) => Promise<void>

interface PanelProps {
  d: PurchaseDetail
  act: Act
  busy: boolean
}

/* ---------- building blocks ---------- */

function Shell({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="bg-muted space-y-3 rounded-lg p-5">
      <h2 className="text-primary text-base font-semibold">{title}</h2>
      {hint && <p className="text-foreground/80 text-xs">{hint}</p>}
      {children}
    </section>
  )
}

function Label({ children, readOnly }: { children: ReactNode; readOnly?: boolean }) {
  const { t } = useTranslation()
  return (
    <p className="text-primary text-xs font-medium">
      {children}
      {readOnly && <span className="text-muted-foreground"> ({t('purchase.read_only')})</span>}
    </p>
  )
}

function TickBox({
  checked,
  onChange,
  label,
  date,
  disabled,
}: {
  checked: boolean
  onChange?: (v: boolean) => void
  label: string
  date?: string | null
  disabled?: boolean
}) {
  return (
    <label
      className={cn(
        'border-border bg-background flex items-center gap-2 rounded-md border px-3 py-2.5 text-sm',
        disabled ? 'opacity-80' : 'cursor-pointer',
      )}
    >
      <Checkbox
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span className="flex-1">{label}</span>
      {date && <span className="text-muted-foreground text-xs">{formatDate(date)}</span>}
    </label>
  )
}

/** Hidden file input + "Hujjat yuklash" button; attaches the file as `kind`. */
function UploadButton({
  d,
  act,
  busy,
  kind,
  label,
}: PanelProps & { kind: string; label?: string }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={ref}
        type="file"
        className="hidden"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          void act(async () => {
            const fileId = await uploadFile(file)
            await procurementApi.document(d.id, kind, fileId)
          }, 'procurement.document_attached')
        }}
      />
      <Button className="w-full" disabled={busy} onClick={() => ref.current?.click()}>
        <Download className="size-4 rotate-180" /> {label ?? t('purchase.upload')}
      </Button>
    </>
  )
}

/** Free comment saved to the purchase history together with the main action. */
function useComment(d: PurchaseDetail) {
  const [text, setText] = useState('')
  const field = <CommentField value={text} onChange={setText} />
  const save = async () => {
    if (text.trim()) await procurementApi.comment(d.id, text.trim(), d.current_stage_no)
  }
  return { text, setText, field, save }
}

function CommentField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  return (
    <Input
      value={value}
      placeholder={t('purchase.comment_placeholder')}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

const hasDoc = (d: PurchaseDetail, kind: string) =>
  d.documents.some((x) => x.document_kind === kind)

/* ---------- step panels ---------- */

/** Step 2 (current API): procurement submits the DXMAP price with its reference. */
function XtReferences(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const [price, setPrice] = useState('')
  const c = useComment(d)
  return (
    <Shell title={t('purchase.panel_xt')} hint={t('purchase.xt2_hint')}>
      <UploadButton {...p} kind="price_reference" label={t('purchase.dxmap_upload')} />
      <Label>{t('purchase.dxmap_price')}</Label>
      <Input
        inputMode="numeric"
        value={price}
        placeholder="0 so'm"
        onChange={(e) => setPrice(e.target.value)}
      />
      {c.field}
      <Button
        className="bg-success text-success-foreground hover:bg-success/90 w-full"
        disabled={!price || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.referencePrice(d.id, await v(), toTiyin(price))
            await c.save()
          }, 'procurement.saved')
        }
      >
        {t('purchase.save')}
      </Button>
    </Shell>
  )
}

/** Step 2: economist sets the budget ID + max price, then approves or rejects. */
function IqApproval(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const [budget, setBudget] = useState(d.allocation?.budget_code ?? '')
  const [max, setMax] = useState('')
  const [overBudget, setOverBudget] = useState('')
  const [reason, setReason] = useState('')
  const ready = tickedMap(d).has('references_submitted')
  return (
    <Shell title={t('purchase.panel_iq')} hint={t('purchase.iq_hint')}>
      <Label readOnly>{t('purchase.dxmap_price')}</Label>
      <Input readOnly value={money(d.allocation?.reference_price_minor)} />
      <Label>{t('purchase.budget_code')}</Label>
      <Input value={budget} onChange={(e) => setBudget(e.target.value)} />
      <Label>{t('purchase.max_price')}</Label>
      <Input
        inputMode="numeric"
        value={max}
        placeholder={d.allocation?.max_price_minor ? money(d.allocation.max_price_minor) : "0 so'm"}
        onChange={(e) => setMax(e.target.value)}
      />
      <Input
        value={overBudget}
        placeholder={t('purchase.over_budget')}
        onChange={(e) => setOverBudget(e.target.value)}
      />
      <Button
        className="w-full"
        disabled={!ready || !budget || (!max && !d.allocation?.max_price_minor) || busy}
        onClick={() =>
          void act(async (v) => {
            if (max || budget !== d.allocation?.budget_code)
              await procurementApi.allocation(d.id, {
                version: await v(),
                budget_code: budget,
                max_price_minor: max ? toTiyin(max) : Number(d.allocation?.max_price_minor ?? 0),
              })
            await procurementApi.approve(d.id, await v(), overBudget || null)
          }, 'procurement.approved')
        }
      >
        {t('purchase.confirm')}
      </Button>
      <UploadButton {...p} kind="other" />
      <div className="border-border space-y-2 border-t pt-3">
        <Input
          value={reason}
          placeholder={t('purchase.comment_placeholder')}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button
          variant="destructive"
          className="w-full"
          disabled={!reason.trim() || busy}
          onClick={() =>
            void act(
              async (v) => procurementApi.returnToXt(d.id, await v(), reason.trim()),
              'procurement.returned',
            )
          }
        >
          {t('purchase.reject')}
        </Button>
      </div>
    </Shell>
  )
}

/** Step 3: deposit amount, then "Ariza berildi" (lot available + applied). */
function XtApplication(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const ticked = tickedMap(d)
  const [deposit, setDeposit] = useState('')
  const c = useComment(d)
  return (
    <Shell title={t('purchase.panel_xt')} hint={t('purchase.xt3_hint')}>
      <Label>{t('purchase.deposit_amount')}</Label>
      <Input
        inputMode="numeric"
        value={deposit}
        placeholder="0 so'm"
        onChange={(e) => setDeposit(e.target.value)}
      />
      {c.field}
      <UploadButton {...p} kind="other" />
      <Button
        className="w-full"
        disabled={!deposit || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.exchange(d.id, await v(), 'deposit', toTiyin(deposit))
            if (!ticked.has('lot_available'))
              await procurementApi.mark(d.id, await v(), 'lot_available')
            await procurementApi.mark(d.id, await v(), 'lot_applied')
            await c.save()
          }, 'procurement.saved')
        }
      >
        {t('purchase.applied')}
      </Button>
    </Shell>
  )
}

/** Step 4: accountant confirms the deposit transfer. */
function BxDeposit(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const deposit = d.exchange.filter(
    (x) => x.kind === 'deposit' && x.trade_attempt === d.trade_attempt,
  )
  const total = deposit.reduce((a, x) => a + Number(x.amount_minor), 0)
  const [on, setOn] = useState(false)
  const c = useComment(d)
  return (
    <Shell title={t('purchase.panel_bx')} hint={t('purchase.bx4_hint')}>
      <Label readOnly>{t('purchase.deposit_amount')}</Label>
      <Input readOnly value={total ? money(total) : '—'} />
      <TickBox checked={on} onChange={setOn} label={t('purchase.deposit_sent')} />
      {c.field}
      <UploadButton {...p} kind="other" />
      <Button
        className="w-full"
        disabled={!on || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.mark(d.id, await v(), 'deposit_sent')
            await c.save()
          }, 'procurement.checkpoint_marked')
        }
      >
        {t('purchase.confirm')}
      </Button>
    </Shell>
  )
}

/** Step 4 (current API): procurement records the winner's price. */
function XtWinner(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const [price, setPrice] = useState('')
  const c = useComment(d)
  return (
    <Shell title={t('purchase.panel_xt')} hint={t('purchase.xt4_hint')}>
      <Label>{t('purchase.winner_price')}</Label>
      <Input
        inputMode="numeric"
        value={price}
        placeholder="0 so'm"
        onChange={(e) => setPrice(e.target.value)}
      />
      {c.field}
      <Button
        className="w-full"
        disabled={!price || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.contractPrice(d.id, await v(), toTiyin(price))
            await c.save()
          }, 'procurement.saved')
        }
      >
        {t('purchase.save')}
      </Button>
    </Shell>
  )
}

/** Step 5a: contract file + payment period (start → end). */
function XtContract(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const c = useComment(d)
  const contractDoc = d.documents.find((x) => x.document_kind === 'contract')
  const valid = start && end && daysBetween(start, end) >= 0 && contractDoc
  return (
    <Shell title={t('purchase.panel_xt')} hint={t('purchase.xt5_hint')}>
      <UploadButton {...p} kind="contract" label={t('purchase.contract_upload')} />
      {c.field}
      <div className="border-border space-y-2 border-t pt-3">
        <Label readOnly>{t('purchase.purchase_price')}</Label>
        <Input readOnly value={money(d.contract?.contract_price_minor)} />
        <p className="text-foreground/80 text-xs">{t('purchase.pay_hint')}</p>
        <Label>{t('purchase.pay_start')}</Label>
        <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        <Label>{t('purchase.pay_end')}</Label>
        <Input
          type="date"
          value={end}
          min={start || undefined}
          onChange={(e) => setEnd(e.target.value)}
        />
        <Button
          className="bg-success text-success-foreground hover:bg-success/90 w-full"
          disabled={!valid || busy}
          onClick={() =>
            void act(async (v) => {
              await procurementApi.contract(d.id, {
                version: await v(),
                resolution_date: start,
                payment_term_days: daysBetween(start, end),
                contract_file_id: contractDoc?.file_id ?? null,
              })
              await c.save()
            }, 'procurement.saved')
          }
        >
          {t('purchase.save')}
        </Button>
      </div>
    </Shell>
  )
}

/** Step 5b: lawyer's check. */
function YrLegal(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const done = tickedMap(d).get('legal_review')
  const [on, setOn] = useState(false)
  const c = useComment(d)
  return (
    <Shell title={t('purchase.panel_yr')} hint={t('purchase.yr_hint')}>
      <TickBox
        checked={Boolean(done) || on}
        disabled={Boolean(done)}
        onChange={setOn}
        label={t('purchase.legal_done')}
        date={done ?? undefined}
      />
      {c.field}
      <UploadButton {...p} kind="other" />
      {!done && (
        <Button
          className="w-full"
          disabled={!on || busy}
          onClick={() =>
            void act(async (v) => {
              await procurementApi.mark(d.id, await v(), 'legal_review')
              await c.save()
            }, 'procurement.checkpoint_marked')
          }
        >
          {t('purchase.confirm')}
        </Button>
      )}
    </Shell>
  )
}

/** Step 6: accountant closes the contract account before the payment due date. */
function BxPayment(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const due = d.stages.find((s) => s.stage_no === 6)?.due_on
  const [on, setOn] = useState(false)
  const c = useComment(d)
  return (
    <Shell title={t('purchase.panel_bx')} hint={t('purchase.bx6_hint')}>
      <Label readOnly>{t('purchase.pay_due')}</Label>
      <Input readOnly value={due ? formatDate(due) : '—'} />
      <TickBox checked={on} onChange={setOn} label={t('purchase.account_closed')} />
      {c.field}
      <UploadButton {...p} kind="other" />
      <Button
        className="bg-success text-success-foreground hover:bg-success/90 w-full"
        disabled={!on || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.mark(d.id, await v(), 'contract_account_closed')
            await c.save()
          }, 'procurement.checkpoint_marked')
        }
      >
        {t('purchase.save')}
      </Button>
    </Shell>
  )
}

/** Step 7: delivery due date. */
function XtDelivery(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const [date, setDate] = useState('')
  const c = useComment(d)
  return (
    <Shell title={t('purchase.panel_xt')} hint={t('purchase.xt7_hint')}>
      <Label>{t('purchase.delivery_date')}</Label>
      <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      {c.field}
      <UploadButton {...p} kind="other" />
      <Button
        className="w-full"
        disabled={!date || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.deliveryDate(d.id, await v(), date)
            await c.save()
          }, 'procurement.saved')
        }
      >
        {t('purchase.confirm')}
      </Button>
    </Shell>
  )
}

/** Step 8: facility manager — power of attorney first, then arrival and compliance. */
function XmAcceptance(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const ticked = tickedMap(d)
  const arrivedAt = ticked.get('goods_arrived')
  const [arrived, setArrived] = useState(false)
  const [result, setResult] = useState<'yes' | 'no' | ''>('')
  const [comment, setComment] = useState('')
  const poa = hasDoc(d, 'power_of_attorney')
  const needComment = result === 'no' && !comment.trim()
  const canSubmit =
    poa && (Boolean(arrivedAt) || arrived) && (result !== '' || !arrivedAt) && !needComment
  return (
    <Shell title={t('purchase.panel_xm')} hint={t('purchase.xm_hint')}>
      <Label readOnly>{t('purchase.delivery_date')}</Label>
      <Input
        readOnly
        value={d.delivery?.delivery_due_date ? formatDate(d.delivery.delivery_due_date) : '—'}
      />
      {!poa && <p className="text-destructive text-xs font-medium">{t('purchase.poa_required')}</p>}
      <UploadButton {...p} kind="power_of_attorney" label={t('purchase.poa_upload')} />
      <TickBox
        checked={Boolean(arrivedAt) || arrived}
        disabled={Boolean(arrivedAt) || !poa}
        onChange={setArrived}
        label={t('purchase.arrived')}
        date={arrivedAt ?? undefined}
      />
      <TickBox
        checked={result === 'yes'}
        disabled={!poa}
        onChange={(v) => setResult(v ? 'yes' : '')}
        label={t('purchase.compliant')}
      />
      <TickBox
        checked={result === 'no'}
        disabled={!poa}
        onChange={(v) => setResult(v ? 'no' : '')}
        label={t('purchase.non_compliant')}
      />
      <Input
        value={comment}
        placeholder={
          result === 'no' ? t('purchase.non_compliant_comment') : t('purchase.comment_placeholder')
        }
        onChange={(e) => setComment(e.target.value)}
      />
      <UploadButton {...p} kind="other" />
      <Button
        className="w-full"
        disabled={!canSubmit || busy}
        onClick={() =>
          void act(async (v) => {
            if (!arrivedAt) await procurementApi.mark(d.id, await v(), 'goods_arrived')
            if (result)
              await procurementApi.goodsStatus(d.id, {
                version: await v(),
                compliant: result === 'yes',
                comment: comment.trim() || null,
              })
            else if (comment.trim()) await procurementApi.comment(d.id, comment.trim(), 8)
          }, 'procurement.saved')
        }
      >
        {t('purchase.confirm')}
      </Button>
    </Shell>
  )
}

/** Step 9: accountant closes the invoice (invoice document required). */
function BxInvoice(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const [on, setOn] = useState(false)
  const c = useComment(d)
  const invoice = hasDoc(d, 'invoice')
  return (
    <Shell title={t('purchase.panel_bx')} hint={t('purchase.bx9_hint')}>
      <TickBox checked={on} onChange={setOn} label={t('purchase.invoice_closed')} />
      {!invoice && (
        <p className="text-destructive text-xs font-medium">{t('purchase.invoice_required')}</p>
      )}
      {c.field}
      <UploadButton {...p} kind="invoice" />
      <Button
        className="w-full"
        disabled={!on || !invoice || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.mark(d.id, await v(), 'invoice_closed')
            await c.save()
          }, 'procurement.checkpoint_marked')
        }
      >
        {t('purchase.confirm')}
      </Button>
    </Shell>
  )
}

const REPORT = ['fully_closed', 'has_defects', 'not_closed'] as const

/** Step 10: report status, commission, returned deposit, then close. */
function XtClosure(p: PanelProps) {
  const { t } = useTranslation()
  const { d, act, busy } = p
  const [report, setReport] = useState<(typeof REPORT)[number] | ''>(d.closure?.report_status ?? '')
  const [commission, setCommission] = useState('')
  const [refund, setRefund] = useState('')
  const [comment, setComment] = useState('')
  const deposit = d.exchange
    .filter((x) => x.kind === 'deposit' && x.trade_attempt === d.trade_attempt)
    .reduce((a, x) => a + Number(x.amount_minor), 0)
  const mismatch =
    commission !== '' &&
    refund !== '' &&
    deposit > 0 &&
    toTiyin(commission) + toTiyin(refund) !== deposit
  return (
    <Shell title={t('purchase.panel_xt')} hint={t('purchase.xt10_hint')}>
      <div className="border-border bg-background grid grid-cols-3 overflow-hidden rounded-md border text-xs">
        {REPORT.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setReport(r)}
            className={cn(
              'border-border border-r px-2 py-2 last:border-r-0',
              report === r ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
            )}
          >
            {t(`procurement.report_statuses.${r}`)}
          </button>
        ))}
      </div>
      <Label>{t('purchase.commission')}</Label>
      <Input
        inputMode="numeric"
        value={commission}
        placeholder="0 so'm"
        onChange={(e) => setCommission(e.target.value)}
      />
      <Label>{t('purchase.refund')}</Label>
      <Input
        inputMode="numeric"
        value={refund}
        placeholder="0 so'm"
        onChange={(e) => setRefund(e.target.value)}
      />
      {mismatch && <p className="text-destructive text-xs font-medium">{t('purchase.mismatch')}</p>}
      <Input
        value={comment}
        placeholder={t('purchase.comment_placeholder')}
        onChange={(e) => setComment(e.target.value)}
      />
      <UploadButton {...p} kind="other" />
      <Button
        className="w-full"
        disabled={!report || (mismatch && !comment.trim()) || busy}
        onClick={() =>
          void act(async (v) => {
            await procurementApi.reportStatus(d.id, {
              version: await v(),
              report_status: report,
              commission_minor: commission ? toTiyin(commission) : null,
              refund_minor: refund ? toTiyin(refund) : null,
            })
            if (commission)
              await procurementApi.exchange(d.id, await v(), 'commission', toTiyin(commission))
            if (refund) await procurementApi.exchange(d.id, await v(), 'refund', toTiyin(refund))
            await procurementApi.complete(d.id, await v(), comment.trim() || null)
          }, 'procurement.completed')
        }
      >
        {t('purchase.close_purchase')}
      </Button>
    </Shell>
  )
}

/* ---------- router ---------- */

/** Picks the panels the current user may act on at the current step (several if delegated). */
export function ActionPanels({ d, act, busy }: PanelProps) {
  const p = { d, act, busy }
  const stage = d.current_stage_no
  const ticked = tickedMap(d)
  const perms = {
    reference: usePermission('purchases:update:reference_price'),
    approve: usePermission('purchases:approve'),
    applied: usePermission('checkpoints:mark:lot_applied'),
    deposit: usePermission('checkpoints:mark:deposit_sent'),
    winner: usePermission('purchases:update:contract_price'),
    contract: usePermission('purchases:update:payment_term'),
    legal: usePermission('checkpoints:mark:legal_review'),
    paid: usePermission('checkpoints:mark:contract_account_closed'),
    delivery: usePermission('purchases:update:delivery_date'),
    goods: usePermission('purchases:update:goods_status'),
    invoice: usePermission('checkpoints:mark:invoice_closed'),
    report: usePermission('purchases:update:report_status'),
  }

  const panels: ReactNode[] = []
  if (stage === 2 && perms.reference && !ticked.has('references_submitted'))
    panels.push(<XtReferences key="xt2" {...p} />)
  if (stage === 2 && perms.approve) panels.push(<IqApproval key="iq2" {...p} />)
  if (stage === 3 && perms.applied) panels.push(<XtApplication key="xt3" {...p} />)
  if (stage === 4 && perms.deposit && !ticked.has('deposit_sent'))
    panels.push(<BxDeposit key="bx4" {...p} />)
  if (stage === 4 && perms.winner && ticked.has('deposit_sent'))
    panels.push(<XtWinner key="xt4" {...p} />)
  if (stage === 5 && perms.contract && !ticked.has('contract_uploaded'))
    panels.push(<XtContract key="xt5" {...p} />)
  if (stage === 5 && perms.legal) panels.push(<YrLegal key="yr5" {...p} />)
  if (stage === 6 && perms.paid) panels.push(<BxPayment key="bx6" {...p} />)
  if (stage === 7 && perms.delivery) panels.push(<XtDelivery key="xt7" {...p} />)
  if (stage === 8 && perms.goods) panels.push(<XmAcceptance key="xm8" {...p} />)
  if (stage === 9 && perms.invoice) panels.push(<BxInvoice key="bx9" {...p} />)
  if (stage === 10 && perms.report) panels.push(<XtClosure key="xt10" {...p} />)
  return panels.length ? <div className="space-y-4">{panels}</div> : null
}
