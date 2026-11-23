import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/libs/format'
import type { PurchaseAllocation } from '../types/procurement.types'
import { money } from './helpers'

/** "Moliya ma'lumotlari": shown once the economist has approved step 2. */
export function FinanceCard({ allocation }: { allocation: PurchaseAllocation }) {
  const { t } = useTranslation()
  const cell = (label: string, value: string) => (
    <div className="space-y-1">
      <p className="text-foreground/80 text-xs">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  )
  return (
    <section className="bg-muted space-y-3 rounded-lg p-5">
      <h2 className="text-primary text-base font-semibold">{t('purchase.finance')}</h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cell(t('purchase.budget_code'), allocation.budget_code ?? '—')}
        {cell(t('purchase.max_price'), money(allocation.max_price_minor))}
        {cell(t('purchase.financing'), t('purchase.allocated'))}
        {cell(
          t('purchase.financing_approved'),
          allocation.approved_at
            ? t('purchase.approved_on', { date: formatDate(allocation.approved_at) })
            : '—',
        )}
      </div>
    </section>
  )
}
