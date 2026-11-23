import { Injectable } from '@nestjs/common';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import type {
  AuditLogRow,
  DomainEventRow,
  ResolvedUser,
} from '../entities/audit-log.entity.js';
import { AuditLogsRepository } from '../repositories/audit-logs.repository.js';
import type { ListAuditLogsQuery } from '../validators/audit-logs.validator.js';

const ACTOR_KEYS = ['actor_id', 'user_id', 'created_by', 'updated_by', 'deleted_by'] as const;
const NO_MATCH = '00000000-0000-0000-0000-000000000000';

/** Read-only projection of `domain_events` into audit entries, resolving the actor and,
 * for delegated actions, the person acted for. */
@Injectable()
export class AuditLogsService {
  constructor(private readonly audit: AuditLogsRepository) {}

  private strField(row: DomainEventRow, key: string): string | null {
    const v = row.payload[key];
    return typeof v === 'string' ? v : null;
  }

  private actorId(row: DomainEventRow): string | null {
    for (const key of ACTOR_KEYS) {
      const v = this.strField(row, key);
      if (v) return v;
    }
    return null;
  }

  private entityId(row: DomainEventRow): string | null {
    return this.strField(row, `${row.aggregate}_id`);
  }

  private project(row: DomainEventRow, users: Map<string, ResolvedUser>): AuditLogRow {
    const actorId = this.actorId(row);
    const onBehalfId = this.strField(row, 'on_behalf_of');
    return {
      id: row.id,
      occurred_at: row.created_at,
      actor: actorId ? (users.get(actorId) ?? null) : null,
      on_behalf_of: onBehalfId ? (users.get(onBehalfId) ?? null) : null,
      action: row.event_name,
      entity_type: row.aggregate,
      entity_id: this.entityId(row),
      payload: row.payload,
    };
  }

  async list(query: ListAuditLogsQuery): Promise<{
    items: AuditLogRow[];
    page: number;
    limit: number;
    total: number;
  }> {
    let actorId = query.actor_id;
    if (!actorId && query.actor_number) {
      actorId = (await this.audit.idForNumber(query.actor_number)) ?? NO_MATCH;
    }
    const { items, total } = await this.audit.list({
      entityType: query.entity_type,
      entityId: query.entity_id,
      event: query.event,
      actorId,
      from: query.from,
      to: query.to,
      sort: query.sort,
      order: query.order,
      page: query.page,
      limit: query.limit,
    });
    const ids = new Set<string>();
    for (const row of items) {
      const a = this.actorId(row);
      if (a) ids.add(a);
      const o = this.strField(row, 'on_behalf_of');
      if (o) ids.add(o);
    }
    const users = await this.audit.resolveUsers([...ids]);
    return {
      items: items.map((row) => this.project(row, users)),
      page: query.page,
      limit: query.limit,
      total,
    };
  }

  async facets(): Promise<{ entity_types: string[]; events: string[] }> {
    return this.audit.facets();
  }

  async stats(): Promise<{ total: number; today: number; this_week: number }> {
    return this.audit.stats();
  }

  async byId(id: string): Promise<AuditLogRow> {
    const row = await this.audit.findById(id);
    if (!row) throw new AppError(ErrorCode.AUDIT_LOG_NOT_FOUND);
    const ids = [this.actorId(row), this.strField(row, 'on_behalf_of')].filter(
      (x): x is string => Boolean(x),
    );
    const users = await this.audit.resolveUsers(ids);
    return this.project(row, users);
  }
}
