import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { DomainEventRow, ResolvedUser } from '../entities/audit-log.entity.js';

/** The acting user of an event: the explicit actor, else the common FEAT-01 fallbacks. */
const ACTOR_EXPR = `COALESCE(payload->>'actor_id', payload->>'user_id',
  payload->>'created_by', payload->>'updated_by', payload->>'deleted_by')`;

export interface AuditFilter {
  entityType?: string;
  entityId?: string;
  event?: string;
  actorId?: string;
  from?: string;
  to?: string;
  sort?: string;
  order?: string;
  page: number;
  limit: number;
}

interface UserNameRow {
  id: string;
  number: string;
  last_name: string | null;
  first_name: string | null;
  middle_name: string | null;
}

/** Reads the append-only `domain_events` table and resolves actor users. No writes. */
@Injectable()
export class AuditLogsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  private buildWhere(filter: AuditFilter): { whereSql: string; params: unknown[] } {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.entityType) {
      params.push(filter.entityType);
      where.push(`aggregate = $${params.length}`);
    }
    if (filter.event) {
      params.push(filter.event);
      where.push(`event_name = $${params.length}`);
    }
    if (filter.actorId) {
      params.push(filter.actorId);
      where.push(`${ACTOR_EXPR} = $${params.length}`);
    }
    if (filter.entityId) {
      params.push(filter.entityId);
      where.push(
        `EXISTS (SELECT 1 FROM jsonb_each_text(payload) kv WHERE kv.value = $${params.length})`,
      );
    }
    if (filter.from) {
      params.push(filter.from);
      where.push(`(created_at AT TIME ZONE 'Asia/Tashkent')::date >= $${params.length}`);
    }
    if (filter.to) {
      params.push(filter.to);
      where.push(`(created_at AT TIME ZONE 'Asia/Tashkent')::date <= $${params.length}`);
    }
    return { whereSql: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '', params };
  }

  async stats(): Promise<{ total: number; today: number; this_week: number }> {
    const rows = await this.db.query<{ total: number; today: number; this_week: number }[]>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Tashkent')::date
                = (now() AT TIME ZONE 'Asia/Tashkent')::date)::int AS today,
              count(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Tashkent')
                >= date_trunc('week', now() AT TIME ZONE 'Asia/Tashkent'))::int AS this_week
         FROM domain_events`,
    );
    return rows[0] ?? { total: 0, today: 0, this_week: 0 };
  }

  async list(filter: AuditFilter): Promise<{ items: DomainEventRow[]; total: number }> {
    const { whereSql, params } = this.buildWhere(filter);
    const totals = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM domain_events ${whereSql}`,
      params,
    );
    const total = Number(totals[0]?.count ?? 0);
    params.push(filter.limit);
    const limitIdx = params.length;
    params.push((filter.page - 1) * filter.limit);
    const offsetIdx = params.length;
    const sortCol = filter.sort === 'aggregate' ? 'aggregate' : 'created_at';
    const dir = filter.order === 'asc' ? 'ASC' : 'DESC';
    const items = await this.db.query<DomainEventRow[]>(
      `SELECT id, aggregate, event_name, payload, created_at FROM domain_events ${whereSql}
        ORDER BY ${sortCol} ${dir}, id DESC LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params,
    );
    return { items, total };
  }

  async findById(id: string): Promise<DomainEventRow | null> {
    const rows = await this.db.query<DomainEventRow[]>(
      `SELECT id, aggregate, event_name, payload, created_at FROM domain_events WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async facets(): Promise<{ entity_types: string[]; events: string[] }> {
    const types = await this.db.query<{ aggregate: string }[]>(
      `SELECT DISTINCT aggregate FROM domain_events ORDER BY aggregate`,
    );
    const events = await this.db.query<{ event_name: string }[]>(
      `SELECT DISTINCT event_name FROM domain_events ORDER BY event_name`,
    );
    return {
      entity_types: types.map((t) => t.aggregate),
      events: events.map((e) => e.event_name),
    };
  }

  async idForNumber(number: string): Promise<string | null> {
    const rows = await this.db.query<{ id: string }[]>(
      `SELECT id FROM users WHERE number = $1`,
      [number],
    );
    return rows[0]?.id ?? null;
  }

  /** Resolve a set of user ids to number + full name (last first middle). */
  async resolveUsers(ids: string[]): Promise<Map<string, ResolvedUser>> {
    const map = new Map<string, ResolvedUser>();
    if (ids.length === 0) return map;
    const rows = await this.db.query<UserNameRow[]>(
      `SELECT u.id, u.number, p.last_name, p.first_name, p.middle_name
         FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
        WHERE u.id = ANY($1::uuid[])`,
      [ids],
    );
    for (const r of rows) {
      const name = [r.last_name, r.first_name, r.middle_name]
        .filter((x): x is string => Boolean(x))
        .join(' ');
      map.set(r.id, { id: r.id, number: r.number, name });
    }
    return map;
  }
}
