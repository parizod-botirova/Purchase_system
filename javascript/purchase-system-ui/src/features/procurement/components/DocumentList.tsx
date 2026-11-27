import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { FileText } from '@/shared/components/widgets/Icons'
import { ApiError, api } from '@/shared/libs/api'
import type { PurchaseDocument } from '../types/procurement.types'

const KINDS = [
  'price_reference',
  'specification',
  'report',
  'contract',
  'power_of_attorney',
  'invoice',
  'acceptance_act',
  'resolution',
]

const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png'

/** Lists attached documents and attaches one: picks a file, uploads it to `POST /files`
 * (FEAT-00) to get a `file_id`, then calls `onAttach` with the chosen kind. */
export function DocumentList({
  documents,
  canUpload,
  onAttach,
  busy,
}: {
  documents: PurchaseDocument[]
  canUpload: boolean
  onAttach: (kind: string, fileId: string) => void
  busy: boolean
}) {
  const { t } = useTranslation()
  const [kind, setKind] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  async function attach() {
    if (!kind || !file) return
    setUploading(true)
    setError('')
    try {
      const { data } = await api.upload<{ file_id: string }>('/files', file)
      onAttach(kind, data.file_id)
      setKind('')
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : t('procurement.upload_failed', { defaultValue: 'Upload failed' }),
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-3">
      {documents.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('procurement.no_documents')}</p>
      ) : (
        <ul className="space-y-1">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center gap-2 text-sm">
              <FileText className="text-muted-foreground size-4" />
              <span>
                {t(`procurement.doc_kinds.${d.document_kind}`, { defaultValue: d.document_kind })}
              </span>
              {d.file_name && <span className="text-muted-foreground">· {d.file_name}</span>}
            </li>
          ))}
        </ul>
      )}
      {canUpload && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={kind || undefined} onValueChange={(v) => setKind(v)}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(`procurement.doc_kinds.${k}`, { defaultValue: k })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              aria-label={t('procurement.attach')}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-muted-foreground file:bg-secondary file:text-secondary-foreground hover:file:bg-secondary/80 max-w-64 text-sm file:mr-2 file:rounded-md file:border-0 file:px-3 file:py-1.5 file:text-sm"
            />
            <Button size="sm" disabled={!kind || !file || busy || uploading} onClick={attach}>
              {uploading
                ? t('procurement.uploading', { defaultValue: '…' })
                : t('procurement.attach')}
            </Button>
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>
      )}
    </div>
  )
}
