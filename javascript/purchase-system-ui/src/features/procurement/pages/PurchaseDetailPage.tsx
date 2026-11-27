import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { RaiseIssueDialog } from '@/features/issue/components/RaiseIssueDialog'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Input } from '@/shared/components/ui/input'
import { AlertTriangle, Check, ChevronRight, Eye } from '@/shared/components/widgets/Icons'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { cn } from '@/shared/libs/utils'
import { procurementApi } from '../api/procurement.api'
import { ActionPanels, type Act } from '../detail/ActionPanels'
import { CommentHistory } from '../detail/CommentHistory'
import { DocumentsCard } from '../detail/DocumentsCard'
import { FinanceCard } from '../detail/FinanceCard'
import { InfoCard } from '../detail/InfoCard'
import { StageTracker } from '../detail/StageTracker'
import { myStages, panelKeys, usePanelPerms, waitingOn } from '../detail/turn'
import { PURCHASES_KEY, usePurchase } from '../queries/procurement.queries'

/**
 * Purchase window, laid out as Figma "4 · Ish jarayoni": info card, step tracker with the
 * "Joriy qadam" ticks, comment history, documents, financial data and one action panel per
 * role and step. The previous layout is kept as `PurchaseDetailPageLegacy` (switch in router).
 */
export function PurchaseDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { number } = useParams<{ number: string }>()
  const q = usePurchase(number)
  const [busy, setBusy] = useState(false)
  const [stopOpen, setStopOpen] = useState(false)
  const [stopReason, setStopReason] = useState('')
  const [repeatReason, setRepeatReason] = useState('')
  const [raiseOpen, setRaiseOpen] = useState(false)

  const canStop = usePermission('purchases:stop')
  const canRepeat = usePermission('purchases:repeat_trade')
  const canRaise = usePermission('issues:create')
  const perms = usePanelPerms()

  const act: Act = async (fn, okKey) => {
    if (!number) return
    setBusy(true)
    const version = async () => (await procurementApi.detail(number)).data.version
    try {
      await fn(version)
      toast.success(t(okKey))
    } catch (e) {
      toast.error(apiMessage(e))
    } finally {
      setBusy(false)
      void qc.invalidateQueries({ queryKey: [...PURCHASES_KEY, 'detail', number] })
      void qc.invalidateQueries({ queryKey: [...PURCHASES_KEY, 'list'] })
    }
  }

  if (q.isLoading)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    )
  if (q.isError || !q.data)
    return (
      <div className="border-border space-y-3 rounded-lg border p-8 text-center">
        <p className="text-destructive text-sm">{apiMessage(q.error)}</p>
        <Button variant="outline" onClick={() => navigate('/procurement')}>
          {t('common.back')}
        </Button>
      </div>
    )

  const d = q.data.data
  const open = d.status === 'active' || d.status === 'returned'
  const keys = panelKeys(d, perms)
  const panels = keys.length ? <ActionPanels d={d} act={act} busy={busy} keys={keys} /> : null
  const mine = myStages(perms)
  const sidePanel =
    d.status === 'stopped' ? (
      <section className="bg-muted space-y-2 rounded-lg p-5">
        <h2 className="text-destructive text-base font-semibold">{t('purchase.stopped_title')}</h2>
        {d.status_reason && (
          <p className="border-border bg-background rounded-md border p-3 text-sm">
            {d.status_reason}
          </p>
        )}
      </section>
    ) : d.status === 'returned' && d.status_reason ? (
      <section className="bg-muted space-y-2 rounded-lg p-5">
        <h2 className="text-destructive text-base font-semibold">{t('purchase.returned_title')}</h2>
        <p className="border-border bg-background rounded-md border p-3 text-sm">
          {d.status_reason}
        </p>
      </section>
    ) : null
  const hasSide = Boolean(panels) || Boolean(sidePanel)

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <nav className="flex items-center gap-1.5 text-xs">
        <Link to="/procurement" className="text-primary hover:underline">
          {t('purchase.breadcrumb')}
        </Link>
        <ChevronRight className="text-muted-foreground size-3.5" />
        <span>{d.subject_uz ?? d.number}</span>
      </nav>

      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-primary text-[26px] font-semibold">{d.subject_uz ?? d.number}</h1>
        <span className="text-muted-foreground text-sm">{d.number}</span>
        {d.status !== 'active' && (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
              d.status === 'completed'
                ? 'border-primary text-primary'
                : 'border-destructive text-destructive',
            )}
          >
            {d.status === 'completed' ? (
              <Check className="size-3.5" />
            ) : (
              <AlertTriangle className="size-3.5" />
            )}
            {t(`purchase.badge_${d.status}`)}
          </span>
        )}
        {open && !panels && mine.length === 0 && (
          <span className="bg-muted inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs">
            <Eye className="size-3.5" /> {t('purchase.badge_view')}
          </span>
        )}
        {canRaise && open && (
          <Button variant="outline" className="ml-auto" onClick={() => setRaiseOpen(true)}>
            {t('purchase.raise_issue')}
          </Button>
        )}
      </header>

      {open && !panels && (
        <p className="bg-muted rounded-lg px-4 py-3 text-sm" role="status">
          {t('purchase.turn_now', {
            n: d.status === 'returned' ? 1 : d.current_stage_no,
            stage: t(`procurement.stage_names.${d.status === 'returned' ? 1 : d.current_stage_no}`),
            role: t(`purchase.roles.${waitingOn(d)}`),
          })}{' '}
          <span className="text-muted-foreground">
            {mine.length
              ? t('purchase.turn_mine', { list: mine.join(', ') })
              : t('purchase.turn_view_only')}
          </span>
        </p>
      )}
      <InfoCard d={d} />
      <StageTracker d={d} onStop={canStop && open ? () => setStopOpen(true) : undefined} />
      <CommentHistory comments={d.comments} />

      <div className={cn('grid gap-5', hasSide && 'lg:grid-cols-[1fr_340px]')}>
        <div className="space-y-5">
          <DocumentsCard documents={d.documents} />
          {d.allocation?.approved_at && <FinanceCard allocation={d.allocation} />}
        </div>
        {hasSide && (
          <div className="space-y-4">
            {sidePanel}
            {panels}
          </div>
        )}
      </div>

      <Dialog
        open={stopOpen}
        onClose={() => setStopOpen(false)}
        title={t('purchase.stop_title')}
        description={t('purchase.stop_hint')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStopOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={!stopReason.trim() || busy}
              onClick={() =>
                void act(
                  async (v) => procurementApi.stop(d.id, await v(), stopReason.trim()),
                  'procurement.stopped',
                ).then(() => setStopOpen(false))
              }
            >
              {t('purchase.stop_confirm')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label={t('purchase.stop_reason')}>
            <Input value={stopReason} onChange={(e) => setStopReason(e.target.value)} />
          </Field>
          {canRepeat && d.current_stage_no >= 3 && d.current_stage_no <= 5 && (
            <div className="border-border space-y-2 border-t pt-4">
              <Field label={t('purchase.repeat_reason')}>
                <Input value={repeatReason} onChange={(e) => setRepeatReason(e.target.value)} />
              </Field>
              <Button
                variant="outline"
                disabled={!repeatReason.trim() || busy}
                onClick={() =>
                  void act(
                    async (v) => procurementApi.repeatTrade(d.id, await v(), repeatReason.trim()),
                    'procurement.repeated',
                  ).then(() => setStopOpen(false))
                }
              >
                {t('purchase.repeat')}
              </Button>
            </div>
          )}
        </div>
      </Dialog>

      <RaiseIssueDialog purchaseId={d.id} open={raiseOpen} onClose={() => setRaiseOpen(false)} />
    </div>
  )
}
