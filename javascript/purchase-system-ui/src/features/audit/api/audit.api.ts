import { api } from '@/shared/libs/api'
import type { AuditFacets, AuditLog, AuditStats } from '../types/audit.types'

export const auditApi = {
  list: (query: string) => api.get<AuditLog[]>(`/audit-logs${query}`),
  stats: () => api.get<AuditStats>('/audit-logs/stats'),
  facets: () => api.get<AuditFacets>('/audit-logs/facets'),
  one: (id: string) => api.get<AuditLog>(`/audit-logs/${id}`),
}
