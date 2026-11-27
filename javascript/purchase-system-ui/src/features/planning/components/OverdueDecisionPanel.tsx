import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Field } from '@/shared/components/ui/field'
import { apiMessage } from '@/shared/libs/apiError'
import { cn } from '@/shared/libs/utils'
import { formatDate, formatMoneyTiyin } from '@/shared/libs/format'
import { useDecideDecision, useProposeDecision } from '../queries/planning.queries'
import type { PlanDecisionKind, PlanItem, PlanItemDecision } from '../types/planning.types'

const TEXTAREA =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const KINDS: PlanDecisionKind[] = ['continue', 'move', 'cancel']

/** Today's quarter in company time; plan years before this year have no quarter left. */
function firstMovableQuarter(planYear: number): number {
  const now = new Date(Date.now() + 5 * 3_600_000)
  const year = now.getUTCFullYear()
  if (planYear < year) return 5
  if (planYear > year) return 1
  return Math.floor(now.getUTCMonth() / 3) + 1
}

/** "Move to Q3" / "Continue (start late)" / "Cancel" — one line for a decision kind. */
function useKindLabel() {
  const { t } = useTranslation()
  return (kind: PlanDecisionKind, target: number | null) =>
    kind === 'move'
      ? t('plan_decision.kind_move_to', { n: target })
      : t(`plan_decision.kind_${kind}`)
}

/**
 * Overdue plan item (Part B §1a): XT proposes continue / move / cancel with a reason; the General
 * Director approves (the change is applied) or rejects (comment required). Shown under the item
 * row of the position card.
 */
export function OverdueItemActions({
  item,
  planYear,
  takenQuarters,
}: {
  item: PlanItem
  planYear: number
  takenQuarters: number[]
}) {
  const { t } = useTranslation()
  const canPropose = usePermission('plan_decisions:create')
  const canDecide = usePermission('plan_decisions:decide')
  const label = useKindLabel()

  if (item.pending_decision_id) {
    return (
      <div className="bg-warning/10 border-warning/40 space-y-2 rounded-md border p-3">
        <p className="text-sm">
          <span className="font-semibold">{t('plan_decision.pending')}:</span>{' '}
          {label(item.pending_decision_kind!, item.pending_decision_target_quarter ?? null)}
        </p>
        {canDecide ? (
          <DecideForm decisionId={item.pending_decision_id} />
        ) : (
          <p className="text-muted-foreground text-xs">{t('plan_decision.waiting_bd')}</p>
        )}
      </div>
    )
  }
  if (!canPropose)
    return <p className="text-muted-foreground text-xs">{t('plan_decision.waiting_xt')}</p>
  return <ProposeForm item={item} planYear={planYear} takenQuarters={takenQuarters} />
}

function ProposeForm({
  item,
  planYear,
  takenQuarters,
}: {
  item: PlanItem
  planYear: number
  takenQuarters: number[]
}) {
  const { t } = useTranslation()
  const propose = useProposeDecision()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<PlanDecisionKind>('continue')
  const [target, setTarget] = useState<number | null>(null)
  const [comment, setComment] = useState('')

  const first = firstMovableQuarter(planYear)
  const targets = [1, 2, 3, 4].filter(
    (q) => q > item.quarter && q >= first && !takenQuarters.includes(q),
  )
  const valid = comment.trim() && (kind !== 'move' || target !== null)

  if (!open)
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        {t('plan_decision.propose')}
      </Button>
    )

  async function submit() {
    try {
      await propose.mutateAsync({
        planItemId: item.id!,
        body: {
          kind,
          comment: comment.trim(),
          ...(kind === 'move' && target ? { target_quarter: target } : {}),
        },
      })
      toast.success(t('plan_decision.proposed_ok'))
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <div className="border-border space-y-3 rounded-md border p-3">
      <div className="flex flex-wrap gap-2" role="radiogroup">
        {KINDS.map((k) => {
          const disabled = k === 'move' && targets.length === 0
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              disabled={disabled}
              onClick={() => setKind(k)}
              className={cn(
                'rounded-md border px-3 py-1.5 text-sm transition-colors disabled:opacity-40',
                kind === k
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border hover:bg-muted',
              )}
            >
              {t(`plan_decision.kind_${k}`)}
            </button>
          )
        })}
      </div>
      <p className="text-muted-foreground text-xs">{t(`plan_decision.hint_${kind}`)}</p>
      {kind === 'move' && (
        <div className="flex flex-wrap gap-2">
          {targets.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setTarget(q)}
              className={cn(
                'rounded-md border px-3 py-1 text-sm',
                target === q ? 'border-primary text-primary font-semibold' : 'border-border',
              )}
            >
              {t('planning.quarter_n', { n: q })}
            </button>
          ))}
        </div>
      )}
      <Field label={t('plan_decision.reason')}>
        <textarea
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className={TEXTAREA}
        />
      </Field>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => void submit()} disabled={!valid || propose.isPending}>
          {t('plan_decision.send_to_bd')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  )
}

function DecideForm({ decisionId }: { decisionId: string }) {
  const { t } = useTranslation()
  const decide = useDecideDecision()
  const [comment, setComment] = useState('')

  async function submit(approve: boolean) {
    try {
      await decide.mutateAsync({ id: decisionId, approve, comment: comment.trim() })
      toast.success(t(approve ? 'plan_decision.approved_ok' : 'plan_decision.rejected_ok'))
    } catch (e) {
      toast.error(apiMessage(e))
    }
  }

  return (
    <div className="space-y-2">
      <Field label={t('plan_decision.bd_comment')}>
        <textarea
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className={TEXTAREA}
        />
      </Field>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => void submit(true)} disabled={decide.isPending}>
          {t('plan_decision.approve')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-destructive"
          onClick={() => void submit(false)}
          disabled={decide.isPending || !comment.trim()}
          title={t('plan_decision.reject_needs_comment')}
        >
          {t('plan_decision.reject')}
        </Button>
      </div>
    </div>
  )
}

/** All proposals and decisions on the position's items, newest first. */
export function DecisionHistory({ decisions }: { decisions: PlanItemDecision[] }) {
  const { t } = useTranslation()
  const label = useKindLabel()
  if (!decisions.length) return null
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{t('plan_decision.history')}</p>
      <ul className="space-y-2">
        {decisions.map((d) => (
          <li key={d.id} className="border-border space-y-1 rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <span className="font-mono text-xs">{d.item_number}</span> ·{' '}
                <span className="font-medium">{label(d.kind, d.target_quarter)}</span> ·{' '}
                <span className="tabular-nums">
                  {formatMoneyTiyin(Number(d.amount_minor), false)}
                </span>
              </span>
              <Badge
                variant={
                  d.status === 'approved'
                    ? 'success'
                    : d.status === 'rejected'
                      ? 'destructive'
                      : 'warning'
                }
              >
                {t(`plan_decision.status_${d.status}`)}
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs">
              {d.proposed_by_number} · {formatDate(d.proposed_at, true)}: {d.proposal_comment}
            </p>
            {d.decided_at && (
              <p className="text-muted-foreground text-xs">
                {d.decided_by_number} · {formatDate(d.decided_at, true)}
                {d.decision_comment ? `: ${d.decision_comment}` : ''}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
