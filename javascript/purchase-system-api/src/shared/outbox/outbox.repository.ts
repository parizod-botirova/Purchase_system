import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '../constants/tokens.js';
import type { Sql } from '../types/sql.types.js';

export interface DomainEventRow {
  id: string;
  aggregate: string;
  event_name: string;
  payload: Record<string, unknown>;
  created_at: Date;
}

/** Transactional outbox (D3): write the event with the data, in the same transaction. */
@Injectable()
export class OutboxRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async add(
    tx: Sql,
    aggregate: string,
    eventName: string,
    payload: Record<string, unknown>,
  ): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      'INSERT INTO domain_events (aggregate, event_name, payload) VALUES ($1, $2, $3) RETURNING id',
      [aggregate, eventName, JSON.stringify(payload)],
    );
    return rows[0].id;
  }

  /** Locks up to `limit` unpublished events for this transaction (other sweepers skip them). */
  async lockPending(tx: Sql, limit: number): Promise<DomainEventRow[]> {
    return tx.query<DomainEventRow[]>(
      `SELECT id, aggregate, event_name, payload, created_at FROM domain_events
       WHERE published_at IS NULL ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED`,
      [limit],
    );
  }

  async markPublished(tx: Sql, ids: string[]): Promise<void> {
    if (ids.length)
      await tx.query(
        'UPDATE domain_events SET published_at = now() WHERE id = ANY($1::uuid[])',
        [ids],
      );
  }

  get dataSource(): DataSource {
    return this.db;
  }
}
