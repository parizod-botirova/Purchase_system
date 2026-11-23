import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { cn } from '@/shared/libs/utils'

/** A short window of page numbers around the current page (max `span`). */
function pageWindow(page: number, totalPages: number, span = 5): number[] {
  const half = Math.floor(span / 2)
  let start = Math.max(1, page - half)
  const end = Math.min(totalPages, start + span - 1)
  start = Math.max(1, end - span + 1)
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
}

function IconButton({
  disabled,
  onClick,
  children,
  label,
}: {
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
  label: string
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  )
}

/** Rich table pagination: "start–end of total", first/prev/pages/next/last, rows-per-page. */
export function TablePagination({
  page,
  limit,
  total,
  onPage,
  onLimit,
  rowsOptions = [10, 14, 20, 50],
}: {
  page: number
  limit: number
  total: number
  onPage: (page: number) => void
  onLimit?: (limit: number) => void
  rowsOptions?: number[]
}) {
  const { t } = useTranslation()
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const start = total === 0 ? 0 : (page - 1) * limit + 1
  const end = Math.min(total, page * limit)
  const pages = pageWindow(page, totalPages)

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-sm">
      <span className="text-muted-foreground">{t('common.range_of', { start, end, total })}</span>

      <div className="flex items-center gap-1">
        <IconButton disabled={page <= 1} onClick={() => onPage(1)} label="First">
          <ChevronsLeft className="size-4" />
        </IconButton>
        <IconButton disabled={page <= 1} onClick={() => onPage(page - 1)} label="Previous">
          <ChevronLeft className="size-4" />
        </IconButton>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPage(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'h-8 min-w-8 rounded-md px-2 text-sm font-medium transition-colors',
              p === page
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-accent',
            )}
          >
            {p}
          </button>
        ))}
        <IconButton disabled={page >= totalPages} onClick={() => onPage(page + 1)} label="Next">
          <ChevronRight className="size-4" />
        </IconButton>
        <IconButton
          disabled={page >= totalPages}
          onClick={() => onPage(totalPages)}
          label="Last"
        >
          <ChevronsRight className="size-4" />
        </IconButton>
      </div>

      {onLimit && (
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{t('common.rows_per_page')}</span>
          <Select value={String(limit)} onValueChange={(v) => onLimit(Number(v))}>
            <SelectTrigger className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {rowsOptions.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  )
}
