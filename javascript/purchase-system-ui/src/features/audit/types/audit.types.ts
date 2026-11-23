export interface AuditActor {
  id: string
  number: string
  name: string
}

export interface AuditLog {
  id: string
  occurred_at: string
  actor: AuditActor | null
  on_behalf_of: AuditActor | null
  action: string
  entity_type: string
  entity_id: string | null
  payload: Record<string, unknown>
}

export interface AuditStats {
  total: number
  today: number
  this_week: number
}

export type AuditSort = 'created_at' | 'aggregate'

export interface AuditFacets {
  entity_types: string[]
  events: string[]
}
