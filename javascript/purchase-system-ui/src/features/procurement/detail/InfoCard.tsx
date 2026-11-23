import { Lock } from '@/shared/components/widgets/Icons'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/libs/format'
import type { PurchaseDetail } from '../types/procurement.types'
import { money } from './helpers'

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-foreground text-xs font-semibold">{label}</p>
      <div className="text-foreground text-sm">{children}</div>
    </div>
  )
}

/** Figma top card: who, what, which plan item, and the three prices. */
export function InfoCard({ d }: { d: PurchaseDetail }) {
  const { t } = useTranslation()
  const unplanned = Boolean(d.added_after_approval)
  return (
    <section className="bg-muted grid gap-x-6 gap-y-4 rounded-lg p-5 sm:grid-cols-2 lg:grid-cols-4">
      <Item label={t('purchase.department')}>{d.department_name_uz ?? '—'}</Item>
      <Item label={t('purchase.plan_id')}>
        {unplanned ? (
          '—'
        ) : (
          <span className="inline-flex items-center gap-1.5">
            {d.plan_item_number ?? '—'}
            <Lock className="size-3.5" aria-hidden />
            <span className="text-muted-foreground text-xs">{t('purchase.by_system')}</span>
          </span>
        )}
      </Item>
      <Item label={t('purchase.type')}>
        <span className="border-border bg-background rounded border px-2 py-0.5 text-xs">
          {t(`procurement.methods.${d.method}`)}
        </span>
      </Item>
      <Item label={t('purchase.started_on')}>{d.started_at ? formatDate(d.started_at) : '—'}</Item>
      <Item label={t('purchase.what')}>{d.subject_uz ?? '—'}</Item>
      <Item label={t('purchase.planned_price')}>
        {unplanned ? '—' : money(d.planned_amount_minor)}
      </Item>
      <Item label={t('purchase.actual_price')}>{money(d.allocation?.reference_price_minor)}</Item>
      <Item label={t('purchase.purchase_price')}>{money(d.contract?.contract_price_minor)}</Item>
    </section>
  )
}
