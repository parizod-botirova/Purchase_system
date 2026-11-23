import { useState } from 'react'
import { usePermission } from '@/features/identity/hooks/usePermission'
import { DEFAULT_COLUMNS, type ListRole } from './columns'

/** Pick the viewer's list profile from what they may do (permissions, never role names). */
export function useListRole(): ListRole {
  const approve = usePermission('purchases:approve')
  const deposit = usePermission('checkpoints:mark:deposit_sent')
  const legal = usePermission('checkpoints:mark:legal_review')
  const goods = usePermission('purchases:update:goods_status')
  const create = usePermission('purchases:create')
  const dashboard = usePermission('dashboard:read')
  if (create) return 'xt'
  if (approve) return 'iq'
  if (deposit) return 'bx'
  if (legal) return 'yr'
  if (goods) return 'xm'
  if (dashboard) return 'bd'
  return 'kp'
}

const key = (role: ListRole) => `purchase-list-columns:${role}`

function read(role: ListRole): string[] | null {
  try {
    const raw = localStorage.getItem(key(role))
    const parsed: unknown = raw ? JSON.parse(raw) : null
    return Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')
      ? (parsed as string[])
      : null
  } catch {
    return null
  }
}

/** Visible column ids for this viewer; remembered per role in this browser only. */
export function useListColumns(role: ListRole) {
  const [visible, setVisible] = useState<string[]>(() => read(role) ?? DEFAULT_COLUMNS[role])
  const save = (next: string[]): void => {
    setVisible(next)
    try {
      localStorage.setItem(key(role), JSON.stringify(next))
    } catch {
      // storage blocked — keep the choice for this session only
    }
  }
  return {
    visible,
    toggle: (id: string) =>
      save(visible.includes(id) ? visible.filter((c) => c !== id) : [...visible, id]),
    reset: () => save(DEFAULT_COLUMNS[role]),
  }
}
