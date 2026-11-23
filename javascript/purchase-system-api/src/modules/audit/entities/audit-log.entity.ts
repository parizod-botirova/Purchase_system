/** A row of the append-only outbox (FEAT-00 `domain_events`). */
export interface DomainEventRow {
  id: string;
  aggregate: string;
  event_name: string;
  payload: Record<string, unknown>;
  created_at: Date;
}

/** A user resolved for display in the audit log. */
export interface ResolvedUser {
  id: string;
  number: string;
  name: string;
}

/** An audit-log entry projected from a domain event. */
export interface AuditLogRow {
  id: string;
  occurred_at: Date;
  actor: ResolvedUser | null;
  on_behalf_of: ResolvedUser | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  payload: Record<string, unknown>;
}
