import { useTranslation } from 'react-i18next'
import { Check, Clock } from '@/shared/components/widgets/Icons'
import { formatDate } from '@/shared/libs/format'
import { cn } from '@/shared/libs/utils'
import type { PurchaseStage } from '../types/procurement.types'

const STAGE_NOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export function PurchaseTimeline({ stages }: { stages: PurchaseStage[] }) {
  const { t } = useTranslation()
  const byNo = new Map(stages.map((s) => [s.stage_no, s]))
  return (
    <ol className="space-y-1">
      {STAGE_NOS.map((n) => {
        const s = byNo.get(n)
        const status = s?.status ?? 'pending'
        return (
          <li
            key={n}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm',
              status === 'current' && 'bg-accent',
            )}
          >
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs',
                status === 'done' && 'border-primary bg-primary text-primary-foreground',
                status === 'current' && 'border-primary text-primary',
                status === 'pending' && 'border-border text-muted-foreground',
              )}
            >
              {status === 'done' ? (
                <Check className="size-3.5" />
              ) : status === 'current' ? (
                <Clock className="size-3.5" />
              ) : (
                n
              )}
            </span>
            <span className={cn('flex-1', status === 'pending' && 'text-muted-foreground')}>
              {t(`procurement.stage_names.${n}`)}
            </span>
            {s?.due_on && (
              <span className="text-muted-foreground text-xs">{formatDate(s.due_on)}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
