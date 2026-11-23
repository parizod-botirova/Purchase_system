import { useQueryClient } from '@tanstack/react-query'
import {
  Banknote,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  Clock3,
  FileText,
  Layers,
  MessageCircle,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Dialog } from '@/shared/components/ui/dialog'
import { Field } from '@/shared/components/ui/field'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { formatDate } from '@/shared/libs/format'
import { issueApi } from '../api/issue.api'
import { ISSUES_KEY, useIssue } from '../queries/issue.queries'
import type { IssueMessageKind, IssueStatus } from '../types/issue.types'

const STATUS_VARIANT: Record<IssueStatus, 'secondary' | 'warning' | 'success' | 'destructive'> = {
  new: 'destructive',
  in_progress: 'warning',
  answered: 'success',
  closed: 'secondary',
}

const KIND_STYLE: Record<
  IssueMessageKind,
  { icon: LucideIcon; tone: string; tile: string; ring: string }
> = {
  problem: { icon: CircleAlert, tone: 'text-destructive', tile: 'bg-destructive/10 text-destructive', ring: 'border-destructive/30' },
  solution: { icon: CheckCircle2, tone: 'text-success', tile: 'bg-success/10 text-success', ring: 'border-success/30' },
  feedback: { icon: RotateCcw, tone: 'text-warning', tile: 'bg-warning/10 text-warning', ring: 'border-warning/40' },
  comment: { icon: MessageCircle, tone: 'text-muted-foreground', tile: 'bg-muted text-muted-foreground', ring: 'border-border' },
}

const TYPE_ICON: Record<string, LucideIcon> = {
  price: Banknote,
  document: FileText,
  deadline: Clock3,
  other: CircleHelp,
}

export function IssueDetailDialog({
  issueId,
  open,
  onClose,
}: {
  issueId: string | undefined
  open: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const q = useIssue(open ? issueId : undefined)
  const canAnswer = usePermission('issues:answer')
  const canCloseOwn = usePermission('issues:close:own')

  const [solution, setSolution] = useState('')
  const [feedback, setFeedback] = useState('')
  const [message, setMessage] = useState('')
  const [notSolvedOpen, setNotSolvedOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  function run(fn: () => Promise<unknown>, okKey: string, reset?: () => void) {
    setBusy(true)
    void fn()
      .then(() => {
        toast.success(t(okKey))
        reset?.()
        void qc.invalidateQueries({ queryKey: [...ISSUES_KEY, 'detail', issueId] })
        void qc.invalidateQueries({ queryKey: [...ISSUES_KEY, 'list'] })
      })
      .catch((e: unknown) => toast.error(apiMessage(e)))
      .finally(() => setBusy(false))
  }

  const d = q.data?.data
  const id = d?.id ?? issueId ?? ''
  const TypeIcon = d ? TYPE_ICON[d.type] ?? CircleHelp : CircleHelp

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={d ? <TypeIcon className="size-5" /> : undefined}
      title={d ? `${d.number}` : t('issue.title')}
      description={d ? t(`issue.types.${d.type}`) : undefined}
      className="max-w-2xl"
    >
      {q.isLoading || !d ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        <div className="space-y-4 py-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <Badge variant={STATUS_VARIANT[d.status]}>{t(`issue.statuses.${d.status}`)}</Badge>
            {d.stage_no ? (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Layers className="size-3.5" /> {t('issue.stage_n', { n: d.stage_no })}
              </span>
            ) : null}
            {d.response_due_on && (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <CalendarClock className="size-3.5" /> {t('issue.due')}: {formatDate(d.response_due_on)}
              </span>
            )}
            {d.purchase_number && (
              <span className="ml-auto font-medium text-foreground">{d.purchase_number}</span>
            )}
          </div>

          <ul className="space-y-3">
            {(d.messages ?? []).map((m) => {
              const cfg = KIND_STYLE[m.kind]
              const Icon = cfg.icon
              return (
                <li key={m.id} className={`rounded-xl border ${cfg.ring} bg-card p-4`}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${cfg.tile}`}>
                      <Icon className="size-4" />
                    </span>
                    <span className={`text-sm font-semibold ${cfg.tone}`}>
                      {t(`issue.message_kinds.${m.kind}`)}
                    </span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {(m.author_name ?? m.author_number ?? '—')}
                      {m.created_at ? ` · ${formatDate(m.created_at, true)}` : ''}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap pl-9 text-sm text-foreground/90">{m.body}</p>
                </li>
              )
            })}
          </ul>

          {d.status === 'new' && canAnswer && (
            <Button disabled={busy} onClick={() => run(() => issueApi.pick(id), 'issue.picked')}>
              {t('issue.pick')}
            </Button>
          )}

          {d.status === 'in_progress' && canAnswer && (
            <Field label={t('issue.solution')}>
              <textarea
                value={solution}
                onChange={(e) => setSolution(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:outline-none"
              />
              <div className="mt-2">
                <Button
                  disabled={!solution.trim() || busy}
                  onClick={() => run(() => issueApi.answer(id, solution.trim()), 'issue.answered', () => setSolution(''))}
                >
                  {t('issue.answer')}
                </Button>
              </div>
            </Field>
          )}

          {d.status === 'answered' && canCloseOwn && (
            <div className="space-y-2 rounded-md border border-border p-3">
              <p className="text-sm font-medium">{t('issue.resolve_q')}</p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => run(() => issueApi.close(id, true), 'issue.closed')}>
                  {t('issue.solved')}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => setNotSolvedOpen((o) => !o)}>
                  {t('issue.not_solved')}
                </Button>
              </div>
              {notSolvedOpen && (
                <Field label={t('issue.feedback')}>
                  <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={2}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:outline-none"
                  />
                  <div className="mt-2">
                    <Button
                      variant="outline"
                      disabled={!feedback.trim() || busy}
                      onClick={() =>
                        run(() => issueApi.close(id, false, feedback.trim()), 'issue.reopened', () => {
                          setFeedback('')
                          setNotSolvedOpen(false)
                        })
                      }
                    >
                      {t('issue.send_feedback')}
                    </Button>
                  </div>
                </Field>
              )}
            </div>
          )}

          {d.status !== 'closed' && (
            <form
              className="space-y-2 border-t border-border pt-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (message.trim()) run(() => issueApi.message(id, message.trim()), 'issue.message_added', () => setMessage(''))
              }}
            >
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={2}
                placeholder={t('issue.add_message')}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:outline-none"
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={!message.trim() || busy}>
                  {t('issue.send')}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Dialog>
  )
}
