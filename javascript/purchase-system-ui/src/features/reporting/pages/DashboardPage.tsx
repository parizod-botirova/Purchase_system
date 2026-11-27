import { Clock } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { useAuth } from '@/features/identity/hooks/useAuth'
import { usePermission } from '@/features/identity/hooks/usePermission'
import type { PurchaseListItem } from '@/features/procurement/types/procurement.types'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Spinner } from '@/shared/components/widgets/Spinner'
import { apiMessage } from '@/shared/libs/apiError'
import { cn } from '@/shared/libs/utils'
import type { PlanByQuarter } from '../types/reporting.types'
import { IssuesDonut } from '../components/IssuesDonut'
import { QuarterChart } from '../components/QuarterChart'
import { StageChart } from '../components/StageChart'
import { useActivePurchases, useDashboard } from '../queries/reporting.queries'

/* ---- building blocks (Figma "2 · Bosh sahifa") ---- */

function MetricCard({
  label,
  value,
  sub,
  danger,
}: {
  label: string
  value: number
  sub?: string
  danger?: boolean
}) {
  return (
    <div className="border-border bg-card flex flex-col gap-1 rounded-lg border px-5 py-4">
      <span className="text-foreground text-[13px]">{label}</span>
      <span
        className={cn(
          'text-[28px] leading-9 font-semibold',
          danger ? 'text-destructive' : 'text-primary',
        )}
      >
        {value}
      </span>
      {sub && <span className="text-foreground/80 text-xs">{sub}</span>}
    </div>
  )
}

function QuarterCard({ q, selected }: { q: PlanByQuarter; selected: boolean }) {
  const { t } = useTranslation()
  return (
    <div
      className={cn(
        'bg-muted flex flex-col gap-3 rounded-lg p-5 ring-2 ring-transparent transition-shadow',
        selected && 'ring-primary',
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-primary text-base font-semibold">
          {t('reporting.quarter', { n: q.quarter })}
        </span>
        <span className="text-foreground/80 text-xs">
          {q.timing === 'current' ? (
            <span className="text-primary font-semibold">{t('charts.current_quarter')}</span>
          ) : (
            t(`dashboard.q_range.${q.quarter}`)
          )}
        </span>
      </div>
      <span className="text-foreground text-[22px] leading-7 font-semibold">
        {t('dashboard.purchases_n', { count: q.purchases })}
      </span>
      <div className="bg-border h-px" />
      <dl className="text-foreground/80 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[13px]">
        <dt>{t('dashboard.positions_label')}</dt>
        <dd className="text-foreground text-right font-medium tabular-nums">{q.positions}</dd>
        <dt>{t('charts.plan_completed')}</dt>
        <dd className="text-right tabular-nums">{q.completed}</dd>
        <dt>{t('charts.plan_in_progress')}</dt>
        <dd className="text-right tabular-nums">{q.in_progress}</dd>
        <dt>{t('charts.plan_not_started')}</dt>
        <dd className="text-right tabular-nums">{q.not_started}</dd>
        {q.overdue > 0 && (
          <>
            <dt className="text-destructive font-medium">{t('charts.plan_overdue')}</dt>
            <dd className="text-destructive text-right font-semibold tabular-nums">{q.overdue}</dd>
          </>
        )}
      </dl>
      <Link
        to={q.overdue > 0 ? '/planning?overdue=true' : '/planning'}
        className={cn(
          'mt-auto text-[13px] font-semibold hover:underline',
          q.overdue > 0 ? 'text-destructive' : 'text-primary',
        )}
      >
        {q.overdue > 0 ? t('dashboard.decide_overdue') : t('dashboard.open_list')} →
      </Link>
    </div>
  )
}

function StageCard({
  stageNo,
  count,
  overdue,
}: {
  stageNo: number
  count: number
  overdue: number
}) {
  const { t } = useTranslation()
  return (
    <Link
      to={`/procurement?stage=${stageNo}&status=active`}
      className="bg-muted hover:bg-accent focus-visible:ring-ring flex flex-col gap-2.5 rounded-lg p-4 transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-full text-xs font-semibold">
        {stageNo}
      </span>
      <span className="text-foreground min-h-9 text-[13px] leading-[18px] font-medium">
        {t(`procurement.stage_names.${stageNo}`)}
      </span>
      <span className="text-primary text-2xl leading-[30px] font-semibold">
        {count > 0 ? count : '—'}
      </span>
      {overdue > 0 ? (
        <span className="text-destructive flex items-center gap-1.5 text-xs font-medium">
          <Clock className="size-3.5" />
          {t('dashboard.stage_overdue', { count: overdue })}
        </span>
      ) : (
        <span className="text-foreground/70 text-xs">{t('dashboard.no_overdue')}</span>
      )}
    </Link>
  )
}

function StatusBadge({ status }: { status: PurchaseListItem['status'] }) {
  const { t } = useTranslation()
  const variant =
    status === 'active'
      ? 'default'
      : status === 'completed'
        ? 'success'
        : status === 'returned'
          ? 'warning'
          : 'secondary'
  return <Badge variant={variant}>{t(`procurement.statuses.${status}`)}</Badge>
}

/** Active-purchases preview table (Figma "Faol xaridlar"): overdue first, top 8. */
function ActivePurchases() {
  const { t } = useTranslation()
  const active = useActivePurchases(true)
  const all = active.data?.data ?? []
  const rows = [...all]
    .sort(
      (a, b) =>
        Number(Boolean(b.overdue)) - Number(Boolean(a.overdue)) ||
        (a.overall_due_on ?? '').localeCompare(b.overall_due_on ?? ''),
    )
    .slice(0, 8)

  const fmt = (iso: string | null | undefined) =>
    iso
      ? new Intl.DateTimeFormat('ru-RU', {
          timeZone: 'Asia/Tashkent',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(new Date(iso))
      : '—'

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-primary text-lg font-semibold">{t('dashboard.active_title')}</h2>
          <p className="text-foreground/80 text-[13px]">{t('dashboard.active_sub')}</p>
        </div>
        <Link
          to="/procurement"
          className="text-primary shrink-0 text-[13px] font-semibold hover:underline"
        >
          {t('dashboard.view_all')} →
        </Link>
      </div>

      <div className="border-border overflow-hidden rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-border bg-muted text-foreground border-b text-left">
              <th className="px-4 py-3 font-semibold">{t('dashboard.th_name')}</th>
              <th className="px-4 py-3 font-semibold">{t('dashboard.th_dept')}</th>
              <th className="px-4 py-3 font-semibold">{t('dashboard.th_type')}</th>
              <th className="px-4 py-3 font-semibold">{t('dashboard.th_stage')}</th>
              <th className="px-4 py-3 font-semibold">{t('dashboard.th_deadline')}</th>
              <th className="px-4 py-3 font-semibold">{t('dashboard.th_status')}</th>
            </tr>
          </thead>
          <tbody>
            {active.isLoading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center">
                  <Spinner />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-muted-foreground py-8 text-center">
                  {t('dashboard.active_empty')}
                </td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id} className="border-border hover:bg-muted/40 border-b last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      to={`/purchases/${p.number}`}
                      className="text-foreground hover:text-primary font-medium"
                    >
                      {p.subject_uz || p.number}
                    </Link>
                  </td>
                  <td className="text-foreground/80 px-4 py-3">{p.department_name_uz || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="border-border text-foreground/80 rounded border px-2 py-0.5 text-xs">
                      {t(`procurement.methods.${p.method}`)}
                    </span>
                  </td>
                  <td className="text-foreground px-4 py-3">
                    <span className="text-primary font-medium">{p.current_stage_no}.</span>{' '}
                    {t(`procurement.stage_names.${p.current_stage_no}`)}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3 font-semibold',
                      p.overdue ? 'text-destructive' : 'text-foreground',
                    )}
                  >
                    {fmt(p.overall_due_on)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {all.length > rows.length && (
        <p className="text-muted-foreground text-xs">
          {t('dashboard.showing_n', { shown: rows.length, total: all.length })}
        </p>
      )}
    </section>
  )
}

/* ---- page ---- */

export function DashboardPage() {
  const { t } = useTranslation()
  const canRead = usePermission('dashboard:read')
  const canPurchases = usePermission('purchases:read')
  const canPlan = usePermission('plan:read')
  const canAudit = usePermission('audit_logs:read')
  const { me } = useAuth()
  const dash = useDashboard(canRead)
  const [quarter, setQuarter] = useState<number | null>(null)
  const name = me?.profile ? `${me.profile.first_name} ${me.profile.last_name}` : me?.user.number

  const today = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date())

  // Roles without a dashboard land on their first module (Figma: each role's own menu).
  if (!canRead && canPlan) return <Navigate to="/planning" replace />
  if (!canRead && canPurchases) return <Navigate to="/procurement" replace />
  if (!canRead && canAudit) return <Navigate to="/audit" replace />
  if (!canRead) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-primary text-[28px] font-semibold">{t('nav.dashboard')}</h1>
          {name && <p className="text-muted-foreground text-sm">{name}</p>}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{t('common.app_name')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">{t('dashboard.welcome')}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const d = dash.data?.data
  const planTotals = (d?.plan_by_quarter ?? []).reduce(
    (a, q) => ({ p: a.p + q.purchases, pos: a.pos + q.positions }),
    { p: 0, pos: 0 },
  )
  const stageMap = new Map((d?.purchases_by_stage ?? []).map((s) => [s.stage_no, s]))
  const stageActive = (d?.purchases_by_stage ?? []).reduce((a, s) => a + s.count, 0)
  const stageOverdue = (d?.purchases_by_stage ?? []).reduce((a, s) => a + s.overdue, 0)
  const avg = String(d?.avg_answer_working_days ?? 0).replace('.', ',')

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <header className="space-y-1">
        <h1 className="text-primary text-[28px] leading-9 font-semibold">{t('nav.dashboard')}</h1>
        <p className="text-foreground text-sm">{t('dashboard.subtitle', { date: today })}</p>
      </header>

      {dash.isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : dash.isError ? (
        <div className="border-border space-y-3 rounded-lg border p-8 text-center">
          <p className="text-destructive text-sm">{apiMessage(dash.error)}</p>
          <Button variant="outline" onClick={() => void dash.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : d ? (
        <>
          {/* Muammolar */}
          <section className="space-y-3">
            <h2 className="text-primary text-lg font-semibold">{t('nav.issues')}</h2>
            <div className="grid gap-3 lg:grid-cols-[1fr_360px]">
              <div className="grid gap-3 sm:grid-cols-2">
                <MetricCard label={t('dashboard.open_issues')} value={d.open_issues} />
                <MetricCard
                  label={t('dashboard.answer_overdue')}
                  value={d.issues_past_answer_deadline}
                  danger={d.issues_past_answer_deadline > 0}
                />
                <MetricCard
                  label={t('dashboard.stopped_title')}
                  value={d.paused.purchases}
                  sub={t('dashboard.paused_days', { count: d.paused.total_working_days })}
                />
                <MetricCard
                  label={t('dashboard.solved_short')}
                  value={d.issues_solved_this_month}
                  sub={t('dashboard.avg_answer_sub', { n: avg })}
                />
              </div>
              <div className="border-border bg-card rounded-lg border p-4">
                <IssuesDonut d={d} />
              </div>
            </div>
          </section>

          {/* Reja grafigi */}
          <section className="space-y-4">
            <div className="bg-muted space-y-5 rounded-lg p-6">
              <div className="flex items-end justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-primary text-lg font-semibold">
                    {t('dashboard.plan_section')}
                  </h2>
                  <p className="text-foreground/80 text-[13px]">{t('dashboard.plan_sub')}</p>
                </div>
                <span className="text-foreground text-[13px] font-medium">
                  {t('dashboard.plan_totals', { p: planTotals.p, pos: planTotals.pos })}
                </span>
              </div>
              {d.plan_by_quarter.length ? (
                <QuarterChart data={d.plan_by_quarter} selected={quarter} onSelect={setQuarter} />
              ) : (
                <p className="text-foreground/70 py-8 text-center text-sm">
                  {t('dashboard.no_plan')}
                </p>
              )}
            </div>
            {d.plan_by_quarter.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[...d.plan_by_quarter]
                  .sort((a, b) => a.quarter - b.quarter)
                  .map((q) => (
                    <QuarterCard key={q.quarter} q={q} selected={quarter === q.quarter} />
                  ))}
              </div>
            )}
          </section>

          {/* Bosqichlar bo'yicha faol xaridlar */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-primary text-lg font-semibold">
                {t('dashboard.by_stage_title')}
              </h2>
              <span className="text-foreground text-[13px] font-medium">
                {t('dashboard.stage_totals', { n: stageActive })}
                {stageOverdue > 0 && (
                  <>
                    {' · '}
                    <span className="text-destructive font-semibold">
                      {t('dashboard.stage_overdue', { count: stageOverdue })}
                    </span>
                  </>
                )}
              </span>
            </div>
            <div className="border-border bg-card rounded-lg border p-4">
              <p className="text-muted-foreground mb-1 text-xs">{t('charts.click_hint')}</p>
              <StageChart stages={d.purchases_by_stage} />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                const s = stageMap.get(n)
                return (
                  <StageCard key={n} stageNo={n} count={s?.count ?? 0} overdue={s?.overdue ?? 0} />
                )
              })}
            </div>
          </section>

          <ActivePurchases />
        </>
      ) : null}
    </div>
  )
}
