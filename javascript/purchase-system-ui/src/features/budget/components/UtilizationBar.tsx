import { cn } from '@/shared/libs/utils'

interface Props {
  allocated: number
  cap: number | null
  overCap: boolean
}

/** Allocated-vs-cap utilization. No cap → a muted dash (nothing to utilize against). */
export function UtilizationBar({ allocated, cap, overCap }: Props) {
  if (cap == null || cap <= 0) {
    return <span className="text-xs text-muted-foreground">—</span>
  }
  const pct = Math.min(100, Math.round((allocated / cap) * 100))
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full', overCap ? 'bg-destructive' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={cn('text-xs tabular-nums', overCap && 'text-destructive')}>{pct}%</span>
    </div>
  )
}
