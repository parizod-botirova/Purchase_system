import type { LucideIcon } from 'lucide-react'
import { cn } from '@/shared/libs/utils'

const TONES = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-destructive/10 text-destructive',
  muted: 'bg-muted text-muted-foreground',
} as const

/** Value number tinted to match the tone (muted keeps the default foreground). */
const VALUE_TONES = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
  muted: 'text-foreground',
} as const

export type StatTone = keyof typeof TONES

/** A labelled metric tile with a tinted icon — the dashboard/list stat-card pattern. */
export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = 'primary',
}: {
  label: string
  value: number | string
  sub?: string
  icon: LucideIcon
  tone?: StatTone
}) {
  return (
    <div className="flex min-h-[104px] items-center gap-4 rounded-2xl border border-border bg-card px-6 py-6">
      <span
        className={cn('flex size-14 shrink-0 items-center justify-center rounded-[10px]', TONES[tone])}
      >
        <Icon className="size-8" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <p className={cn('text-[32px] font-bold leading-tight', VALUE_TONES[tone])}>{value}</p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  )
}
