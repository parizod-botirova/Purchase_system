import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/libs/format'
import { cn } from '@/shared/libs/utils'
import type { PurchaseComment } from '../types/procurement.types'

const PREVIEW = 3

/** "Izohlar tarixi": newest first, three rows by default, insert-only. */
export function CommentHistory({ comments }: { comments: PurchaseComment[] }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const sorted = [...comments].sort((a, b) =>
    (b.created_at ?? '').localeCompare(a.created_at ?? ''),
  )
  const rows = all ? sorted : sorted.slice(0, PREVIEW)

  return (
    <section className="bg-muted space-y-3 rounded-lg p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-primary text-base font-semibold">{t('purchase.history')}</h2>
        {sorted.length > PREVIEW && (
          <button
            type="button"
            className="text-primary text-xs font-medium hover:underline"
            onClick={() => setAll((v) => !v)}
          >
            {all ? t('purchase.show_less') : t('purchase.show_all', { n: sorted.length })}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="text-muted-foreground py-2 text-sm">{t('purchase.no_history')}</p>
      ) : (
        <ul className="divide-border divide-y">
          {rows.map((c) => (
            <li key={c.id} className="grid gap-2 py-3 text-xs md:grid-cols-[180px_200px_90px_1fr]">
              <div>
                <p className="font-semibold">
                  {c.stage_no
                    ? `${c.stage_no} · ${t(`procurement.stage_names.${c.stage_no}`)}`
                    : '—'}
                </p>
                {c.created_at && (
                  <p className="text-muted-foreground">{formatDate(c.created_at, true)}</p>
                )}
              </div>
              <p className="text-foreground/80">
                {c.author_role_code ? t(`purchase.roles.${c.author_role_code}`) : ''}
                {c.author_number ? ` · ${c.author_number}` : ''}
              </p>
              <span>
                <span
                  className={cn(
                    'inline-block rounded border px-1.5 py-0.5 text-[10px]',
                    c.issue_id ? 'border-primary text-primary' : 'border-border bg-background',
                  )}
                >
                  {c.issue_id ? t('purchase.tag_issue') : t('purchase.tag_comment')}
                </span>
              </span>
              <p className="text-foreground whitespace-pre-line">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-foreground text-[11px]">{t('purchase.history_note')}</p>
    </section>
  )
}
