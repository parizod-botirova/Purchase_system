import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import { formatDate } from '@/shared/libs/format'
import type { PurchaseComment } from '../types/procurement.types'

export function CommentThread({
  comments,
  canComment,
  onAdd,
  busy,
}: {
  comments: PurchaseComment[]
  canComment: boolean
  onAdd: (body: string) => void
  busy: boolean
}) {
  const { t } = useTranslation()
  const [body, setBody] = useState('')
  return (
    <div className="space-y-3">
      {comments.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('procurement.no_comments')}</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="border-border rounded-md border p-3 text-sm">
              <div className="text-muted-foreground mb-1 flex items-center justify-between text-xs">
                <span>
                  {c.author_name ?? c.author_number ?? '—'}
                  {c.stage_no ? ` · ${t('procurement.stage_n', { n: c.stage_no })}` : ''}
                </span>
                {c.created_at && <span>{formatDate(c.created_at, true)}</span>}
              </div>
              <p className="whitespace-pre-wrap">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      {canComment && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (body.trim()) {
              onAdd(body.trim())
              setBody('')
            }
          }}
          className="flex items-start gap-2"
        >
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={2}
            placeholder={t('procurement.add_comment')}
            className="border-input bg-background focus-visible:ring-ring flex-1 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
          <Button type="submit" size="sm" disabled={!body.trim() || busy}>
            {t('procurement.send')}
          </Button>
        </form>
      )}
    </div>
  )
}
