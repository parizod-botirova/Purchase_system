import { Check, Square } from '@/shared/components/widgets/Icons'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import { formatDate } from '@/shared/libs/format'
import { cn } from '@/shared/libs/utils'
import type { PurchaseDetail } from '../types/procurement.types'
import { JORIY_QADAM, tickedMap } from './helpers'

/**
 * "Jarayon bosqichlari": the current deadline, the 10-step tracker and the 12 "Joriy qadam"
 * ticks with their dates, plus the red stop bar for procurement.
 */
export function StageTracker({ d, onStop }: { d: PurchaseDetail; onStop?: () => void }) {
  const { t } = useTranslation()
  const ticked = tickedMap(d)
  const current = d.stages.find((s) => s.stage_no === d.current_stage_no)
  const due = current?.due_on ?? d.overall_due_on
  const stopped = d.status === 'stopped'
  const completed = d.status === 'completed'

  return (
    <section className="bg-muted space-y-5 rounded-lg p-5">
      <div className="space-y-1">
        <h2 className="text-primary text-base font-semibold">{t('purchase.stages_title')}</h2>
        {due && (
          <p className="text-sm">
            <span className="font-semibold">{t('purchase.due')}</span>{' '}
            <span className={cn('font-semibold', d.overdue ? 'text-destructive' : 'text-primary')}>
              {formatDate(due)}
            </span>
          </p>
        )}
      </div>

      <ol className="grid grid-cols-5 gap-y-4 md:grid-cols-10">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const stage = d.stages.find((s) => s.stage_no === n)
          const done = stage?.status === 'done' || (completed && n <= 10)
          const isCurrent = !completed && n === d.current_stage_no
          return (
            <li key={n} className="relative flex flex-col items-center gap-1.5 text-center">
              {n < 10 && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute top-3.5 left-1/2 hidden h-px w-full translate-x-4 md:block',
                    done ? 'bg-primary' : 'bg-border',
                  )}
                />
              )}
              <span
                className={cn(
                  'relative z-10 flex size-7 items-center justify-center rounded-full border text-xs font-semibold',
                  done && !stopped && 'border-primary bg-primary text-primary-foreground',
                  done && stopped && 'border-destructive bg-destructive text-white',
                  isCurrent && !stopped && 'border-destructive bg-background text-destructive',
                  !done && !isCurrent && 'border-border bg-background text-muted-foreground',
                )}
              >
                {done ? <Check className="size-4" /> : n}
              </span>
              <span
                className={cn(
                  'px-1 text-[11px] leading-tight',
                  isCurrent && !stopped ? 'text-destructive font-semibold' : 'text-foreground/80',
                )}
              >
                {t(`procurement.stage_names.${n}`)}
              </span>
            </li>
          )
        })}
      </ol>

      <div className="border-destructive/60 bg-background rounded-lg border p-4">
        <p className="text-muted-foreground mb-2 text-xs">{t('purchase.current_step')}</p>
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
          {JORIY_QADAM.map(({ code }) => {
            const at = ticked.get(code)
            const on = ticked.has(code)
            return (
              <li key={code} className="flex items-center gap-2 text-xs">
                {on ? (
                  <span className="bg-primary text-primary-foreground flex size-4 shrink-0 items-center justify-center rounded">
                    <Check className="size-3" />
                  </span>
                ) : (
                  <Square className="text-muted-foreground size-4 shrink-0" aria-hidden />
                )}
                <span className={on ? 'text-foreground' : 'text-foreground/70'}>
                  {t(`purchase.checkpoint_names.${code}`)}
                </span>
                <span className="text-muted-foreground">
                  ({on && at ? formatDate(at) : t('purchase.date_placeholder')})
                </span>
              </li>
            )
          })}
        </ul>
      </div>

      {onStop && (
        <Button variant="destructive" className="w-full" onClick={onStop}>
          <Square className="size-3.5 fill-current" /> {t('purchase.stop')}
        </Button>
      )}
    </section>
  )
}
