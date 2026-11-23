import { Download, FileText } from '@/shared/components/widgets/Icons'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { formatDate } from '@/shared/libs/format'
import type { PurchaseDocument } from '../types/procurement.types'
import { downloadFile } from './helpers'

/** "Hujjatlar": files grouped by the day they were attached, each with a download link. */
export function DocumentsCard({ documents }: { documents: PurchaseDocument[] }) {
  const { t } = useTranslation()
  const groups = new Map<string, PurchaseDocument[]>()
  for (const doc of documents) {
    const day = doc.created_at ? formatDate(doc.created_at) : '—'
    groups.set(day, [...(groups.get(day) ?? []), doc])
  }

  const name = (doc: PurchaseDocument) =>
    doc.file_name ?? t(`procurement.doc_kinds.${doc.document_kind}`, doc.document_kind)

  return (
    <section className="bg-muted space-y-3 rounded-lg p-5">
      <h2 className="text-primary text-base font-semibold">{t('purchase.documents')}</h2>
      {documents.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('purchase.no_documents')}</p>
      ) : (
        [...groups.entries()].map(([day, docs]) => (
          <div key={day} className="space-y-2">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="bg-background flex items-center gap-3 rounded-md px-3 py-2.5 text-sm"
              >
                <span className="bg-muted flex size-7 items-center justify-center rounded">
                  <FileText className="text-primary size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 truncate">{name(doc)}</span>
                <button
                  type="button"
                  className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
                  onClick={() =>
                    void downloadFile(doc.file_id, name(doc)).catch(() =>
                      toast.error(t('procurement.upload_failed')),
                    )
                  }
                >
                  <Download className="size-3.5" /> {t('purchase.download')}
                </button>
              </div>
            ))}
            <p className="text-muted-foreground text-[11px]">{day}</p>
          </div>
        ))
      )}
    </section>
  )
}
