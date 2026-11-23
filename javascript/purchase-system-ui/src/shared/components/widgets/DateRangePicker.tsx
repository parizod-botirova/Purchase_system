import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/components/ui/popover'
import { cn } from '@/shared/libs/utils'

export interface DateRange {
  from: string | null
  to: string | null
}

const EMPTY: DateRange = { from: null, to: null }

/** Local `Date` → `YYYY-MM-DD` (no UTC shift). */
function toISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function fmt(iso: string): string {
  return iso.split('-').reverse().join('.')
}

/** Cells for one month, Sunday-first, padded to whole weeks (`null` = blank). */
function monthCells(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month, 1)
  const lead = first.getDay()
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = []
  for (let i = 0; i < lead; i++) cells.push(null)
  for (let d = 1; d <= count; d++) cells.push(new Date(year, month, d))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

function MonthGrid({
  year,
  month,
  weekdays,
  locale,
  draft,
  onPick,
  today,
}: {
  year: number
  month: number
  weekdays: string[]
  locale: string
  draft: DateRange
  onPick: (iso: string) => void
  today: string
}) {
  const title = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month, 1))
  const cells = monthCells(year, month)
  return (
    <div className="w-[15.5rem]">
      <div className="mb-3 text-center text-sm font-semibold capitalize">{title}</div>
      <div className="mb-1 grid grid-cols-7 text-center text-xs text-muted-foreground">
        {weekdays.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />
          const iso = toISO(d)
          const isFrom = iso === draft.from
          const isTo = iso === draft.to
          const inRange =
            draft.from && draft.to && iso > draft.from && iso < draft.to
          const isEnd = isFrom || isTo
          return (
            <div
              key={i}
              className={cn(
                'flex justify-center',
                inRange && 'bg-primary/10',
                isFrom && draft.to && 'rounded-l-md bg-primary/10',
                isTo && draft.from && 'rounded-r-md bg-primary/10',
              )}
            >
              <button
                type="button"
                onClick={() => onPick(iso)}
                className={cn(
                  'size-9 rounded-md text-sm tabular-nums transition-colors',
                  !isEnd && 'hover:bg-muted',
                  !isEnd && iso === today && 'ring-1 ring-primary/40',
                  isEnd && 'bg-primary font-semibold text-primary-foreground',
                )}
              >
                {d.getDate()}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** A date-range picker: a trigger button that opens a two-month popover calendar with range
 * selection and Clear / Done actions. Emits `YYYY-MM-DD` strings; `onChange` fires on Done. */
export function DateRangePicker({
  value,
  onChange,
  className,
}: {
  value: DateRange
  onChange: (v: DateRange) => void
  className?: string
}) {
  const { t, i18n } = useTranslation()
  // Uzbek has no usable Intl month/weekday names (it yields "2026 M11"); fall back to English
  // for the grid labels, as the design reference does. Russian and English keep their own.
  const locale = i18n.language === 'uz' ? 'en' : i18n.language
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange>(value)
  const [view, setView] = useState(() =>
    value.from ? new Date(value.from) : new Date(),
  )

  // Re-seed the draft and view from the committed value each time the popover opens.
  function handleOpenChange(o: boolean) {
    if (o) {
      setDraft(value)
      setView(value.from ? new Date(value.from) : new Date())
    }
    setOpen(o)
  }

  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(
          new Date(2026, 10, 1 + i), // 2026-11-01 is a Sunday
        ),
      ),
    [locale],
  )
  const today = toISO(new Date())

  function pick(iso: string) {
    setDraft((d) => {
      if (!d.from || (d.from && d.to)) return { from: iso, to: null }
      return iso < d.from ? { from: iso, to: d.from } : { from: d.from, to: iso }
    })
  }

  const label =
    value.from && value.to
      ? `${fmt(value.from)} – ${fmt(value.to)}`
      : t('common.any_date')
  const active = Boolean(value.from && value.to)

  const viewYear = view.getFullYear()
  const viewMonth = view.getMonth()
  const next = new Date(viewYear, viewMonth + 1, 1)

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(active && 'border-primary/40 text-primary', className)}
        >
          <Calendar className="size-4" />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-4">
        <div className="mb-2 flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('common.prev')}
            onClick={() => setView(new Date(viewYear, viewMonth - 1, 1))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('common.next')}
            onClick={() => setView(new Date(viewYear, viewMonth + 1, 1))}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row">
          <MonthGrid
            year={viewYear}
            month={viewMonth}
            weekdays={weekdays}
            locale={locale}
            draft={draft}
            onPick={pick}
            today={today}
          />
          <MonthGrid
            year={next.getFullYear()}
            month={next.getMonth()}
            weekdays={weekdays}
            locale={locale}
            draft={draft}
            onPick={pick}
            today={today}
          />
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
          <Button
            variant="ghost"
            onClick={() => {
              setDraft(EMPTY)
              onChange(EMPTY)
            }}
          >
            <X className="size-4" /> {t('common.clear')}
          </Button>
          <Button
            onClick={() => {
              onChange(draft)
              setOpen(false)
            }}
          >
            {t('common.done')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
