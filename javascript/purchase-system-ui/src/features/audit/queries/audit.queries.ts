import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { auditApi } from '../api/audit.api'
import type { AuditSort } from '../types/audit.types'

export interface AuditFilter {
  page: number
  limit: number
  entity_type?: string
  entity_id?: string
  event?: string
  actor_number?: string
  from?: string
  to?: string
  sort?: AuditSort
  order?: 'asc' | 'desc'
}

const FILTER_KEYS = ['entity_type', 'entity_id', 'event', 'actor_number', 'from', 'to'] as const

function buildQuery(f: AuditFilter): string {
  const p = new URLSearchParams()
  p.set('page', String(f.page))
  p.set('limit', String(f.limit))
  for (const k of FILTER_KEYS) {
    const v = f[k]
    if (v && String(v).trim()) p.set(k, String(v).trim())
  }
  if (f.sort) p.set('sort', f.sort)
  if (f.order) p.set('order', f.order)
  return `?${p.toString()}`
}

export function useAuditLogs(f: AuditFilter) {
  return useQuery({
    queryKey: ['audit-logs', f],
    queryFn: () => auditApi.list(buildQuery(f)),
    placeholderData: keepPreviousData,
  })
}

export function useAuditStats() {
  return useQuery({ queryKey: ['audit-stats'], queryFn: async () => (await auditApi.stats()).data })
}

export function useAuditFacets() {
  return useQuery({ queryKey: ['audit-facets'], queryFn: () => auditApi.facets() })
}

export function useAuditLog(id: string | null) {
  return useQuery({
    queryKey: ['audit-log', id],
    queryFn: () => auditApi.one(id as string),
    enabled: Boolean(id),
  })
}
