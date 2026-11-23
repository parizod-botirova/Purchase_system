import { cn } from '@/shared/libs/utils'

/** One-word step state in a list cell: done (primary), waiting, or waiting and overdue (red). */
export function State({
  done,
  doneLabel,
  waitLabel,
  late,
}: {
  done: boolean
  doneLabel: string
  waitLabel: string
  late?: boolean
}) {
  return (
    <span
      className={cn(
        'font-medium',
        done ? 'text-primary' : late ? 'text-destructive' : 'text-primary/80',
      )}
    >
      {done ? doneLabel : waitLabel}
    </span>
  )
}
