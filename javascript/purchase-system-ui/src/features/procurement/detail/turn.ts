import { usePermission } from '@/features/identity/hooks/usePermission'
import type { PurchaseDetail } from '../types/procurement.types'
import { tickedMap } from './helpers'

/**
 * Whose turn it is on a purchase: which action panels the signed-in user gets now, which steps
 * are theirs at all, and which role the purchase waits on. One place, so the panels and the
 * "Hozir N-qadam · … navbatida" notice never disagree.
 */
export type PanelKey =
  'xt2' | 'iq2' | 'xt3' | 'bx4' | 'xt4' | 'xt5' | 'yr5' | 'bx6' | 'xt7' | 'xm8' | 'bx9' | 'xt10'

/** The permissions behind each step's action panel. */
export function usePanelPerms() {
  return {
    start: usePermission('purchases:create'),
    reference: usePermission('purchases:update:reference_price'),
    approve: usePermission('purchases:approve'),
    applied: usePermission('checkpoints:mark:lot_applied'),
    deposit: usePermission('checkpoints:mark:deposit_sent'),
    winner: usePermission('purchases:update:contract_price'),
    contract: usePermission('purchases:update:payment_term'),
    legal: usePermission('checkpoints:mark:legal_review'),
    paid: usePermission('checkpoints:mark:contract_account_closed'),
    delivery: usePermission('purchases:update:delivery_date'),
    goods: usePermission('purchases:update:goods_status'),
    invoice: usePermission('checkpoints:mark:invoice_closed'),
    report: usePermission('purchases:update:report_status'),
  }
}
export type PanelPerms = ReturnType<typeof usePanelPerms>

/** The action panels this user gets on the purchase right now (empty = not their turn). */
export function panelKeys(d: PurchaseDetail, perms: PanelPerms): PanelKey[] {
  if (d.status !== 'active' && d.status !== 'returned') return []
  const stage = d.current_stage_no
  const ticked = tickedMap(d)
  const keys: PanelKey[] = []
  if (stage === 2 && perms.reference && !ticked.has('references_submitted')) keys.push('xt2')
  if (stage === 2 && perms.approve) keys.push('iq2')
  if (stage === 3 && perms.applied) keys.push('xt3')
  if (stage === 4 && perms.deposit && !ticked.has('deposit_sent')) keys.push('bx4')
  if (stage === 4 && perms.winner && ticked.has('deposit_sent')) keys.push('xt4')
  if (stage === 5 && perms.contract && !ticked.has('contract_uploaded')) keys.push('xt5')
  if (stage === 5 && perms.legal) keys.push('yr5')
  if (stage === 6 && perms.paid) keys.push('bx6')
  if (stage === 7 && perms.delivery) keys.push('xt7')
  if (stage === 8 && perms.goods) keys.push('xm8')
  if (stage === 9 && perms.invoice) keys.push('bx9')
  if (stage === 10 && perms.report) keys.push('xt10')
  return keys
}

/** Steps where this user has work, from their permissions (1 = opening the purchase). */
const STAGE_PERMS: Array<[number, Array<keyof PanelPerms>]> = [
  [1, ['start']],
  [2, ['reference', 'approve']],
  [3, ['applied']],
  [4, ['deposit', 'winner']],
  [5, ['contract', 'legal']],
  [6, ['paid']],
  [7, ['delivery']],
  [8, ['goods']],
  [9, ['invoice']],
  [10, ['report']],
]
export function myStages(perms: PanelPerms): number[] {
  return STAGE_PERMS.filter(([, keys]) => keys.some((k) => perms[k])).map(([n]) => n)
}

const STAGE_OWNER: Record<number, string> = {
  1: 'procurement_officer',
  3: 'procurement_officer',
  6: 'accountant',
  7: 'procurement_officer',
  8: 'facility_manager',
  9: 'accountant',
  10: 'procurement_officer',
}

/** The role the purchase waits on now (mirrors the panel rules above). */
export function waitingOn(d: PurchaseDetail): string {
  if (d.status === 'returned') return 'procurement_officer'
  const ticked = tickedMap(d)
  switch (d.current_stage_no) {
    case 2:
      return ticked.has('references_submitted') ? 'economist' : 'procurement_officer'
    case 4:
      return ticked.has('deposit_sent') ? 'procurement_officer' : 'accountant'
    case 5:
      return ticked.has('contract_uploaded') ? 'lawyer' : 'procurement_officer'
    default:
      return STAGE_OWNER[d.current_stage_no] ?? 'procurement_officer'
  }
}
