import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { Check } from '@/shared/components/widgets/Icons'
import type { PurchaseCheckpoint } from '../types/procurement.types'

const CODES = [
  'references_submitted',
  'lot_available',
  'lot_applied',
  'deposit_sent',
  'winner_determined',
  'legal_review',
  'contract_uploaded',
  'contract_account_closed',
  'goods_arrived',
  'goods_compliant',
  'invoice_closed',
  'purchase_completed',
]

export function CheckpointList({
  checkpoints,
  canMark,
  onMark,
  busy,
}: {
  checkpoints: PurchaseCheckpoint[]
  canMark: boolean
  onMark: (code: string) => void
  busy: boolean
}) {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const active = checkpoints.filter((c) => !c.revoked_at)
  const ticked = new Set(active.map((c) => c.checkpoint_code))

  return (
    <div className="space-y-3">
      {active.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('procurement.no_checkpoints')}</p>
      ) : (
        <ul className="space-y-1">
          {active.map((c) => (
            <li key={c.checkpoint_code} className="flex items-center gap-2 text-sm">
              <Check className="text-primary size-4" />
              {t(`procurement.checkpoint_labels.${c.checkpoint_code}`)}
            </li>
          ))}
        </ul>
      )}
      {canMark && (
        <div className="flex items-center gap-2">
          <Select value={code || undefined} onValueChange={(v) => setCode(v)}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {CODES.filter((c) => !ticked.has(c)).map((c) => (
                <SelectItem key={c} value={c}>
                  {t(`procurement.checkpoint_labels.${c}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" disabled={!code || busy} onClick={() => onMark(code)}>
            {t('procurement.mark')}
          </Button>
        </div>
      )}
    </div>
  )
}
