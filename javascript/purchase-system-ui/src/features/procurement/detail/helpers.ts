import { api, getAccessToken } from '@/shared/libs/api'
import { formatMoneyTiyin } from '@/shared/libs/format'
import type { PurchaseDetail } from '../types/procurement.types'

/** The 12 "Joriy qadam" ticks of the process document, in order, with the step they belong to.
 * `economist_approved` is derived from the allocation until the API stores it as a checkpoint. */
export const JORIY_QADAM: Array<{ code: string; stage: number }> = [
  { code: 'lot_available', stage: 1 },
  { code: 'economist_approved', stage: 2 },
  { code: 'lot_applied', stage: 3 },
  { code: 'deposit_sent', stage: 4 },
  { code: 'winner_determined', stage: 5 },
  { code: 'contract_uploaded', stage: 5 },
  { code: 'legal_review', stage: 5 },
  { code: 'contract_account_closed', stage: 6 },
  { code: 'goods_arrived', stage: 8 },
  { code: 'goods_compliant', stage: 8 },
  { code: 'invoice_closed', stage: 9 },
  { code: 'purchase_completed', stage: 10 },
]

/** Ticked checkpoints of the current trade attempt → code → marked_at. */
export function tickedMap(d: PurchaseDetail): Map<string, string | null> {
  const map = new Map<string, string | null>()
  for (const c of d.checkpoints) {
    if (c.trade_attempt === d.trade_attempt && !c.revoked_at)
      map.set(c.checkpoint_code, c.marked_at ?? null)
  }
  if (d.allocation?.approved_at) map.set('economist_approved', d.allocation.approved_at)
  return map
}

export const money = (v: number | string | null | undefined): string =>
  v === null || v === undefined || v === '' ? '—' : formatMoneyTiyin(Number(v))

/** "1 250 000" (so'm, spaces allowed) → integer tiyin. */
export const toTiyin = (soum: string): number =>
  Math.round((Number(soum.replace(/\s/g, '')) || 0) * 100)

/** Whole days between two ISO dates (end − start). */
export function daysBetween(start: string, end: string): number {
  const ms = new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()
  return Math.round(ms / 86_400_000)
}

/** Upload a file to `POST /files` and return its id. */
export async function uploadFile(file: File): Promise<string> {
  const { data } = await api.upload<{ file_id: string }>('/files', file)
  return data.file_id
}

/** Download a stored file: the API answers with a redirect to a signed URL. */
export async function downloadFile(fileId: string, name: string): Promise<void> {
  const base = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080'
  const token = getAccessToken()
  const res = await fetch(`${base}/api/v1/files/${fileId}/download`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) throw new Error(String(res.status))
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
