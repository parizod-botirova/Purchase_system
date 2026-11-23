import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { DelegationRow } from '../entities/delegation.entity.js';

export interface NewDelegation {
  userId: string;
  delegateId: string;
  startsOn: string;
  endsOn: string;
  reason: string;
  createdBy: string | null;
}

const COLUMNS = `id, user_id, delegate_id, starts_on, ends_on, reason,
  created_by, created_at, revoked_at, revoked_by`;

/** Substitutes: no overlapping active rows per user is enforced in the DB by
 * ex_user_delegations_no_overlap (the service maps that violation to DELEGATION_OVERLAP). */
@Injectable()
export class DelegationsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  /** Insert in the caller's transaction. May raise the exclusion violation (23P01). */
  async create(tx: Sql, input: NewDelegation): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO user_delegations (user_id, delegate_id, starts_on, ends_on, reason, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        input.userId,
        input.delegateId,
        input.startsOn,
        input.endsOn,
        input.reason,
        input.createdBy,
      ],
    );
    return rows[0].id;
  }

  async findById(id: string): Promise<DelegationRow | null> {
    const rows = await this.db.query<DelegationRow[]>(
      `SELECT ${COLUMNS} FROM user_delegations WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async list(filter: {
    active?: boolean;
    userId?: string;
    page: number;
    limit: number;
  }): Promise<{ items: DelegationRow[]; total: number }> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.userId) {
      params.push(filter.userId);
      where.push(`user_id = $${params.length}`);
    }
    if (filter.active === true)
      where.push(
        `revoked_at IS NULL AND (now() AT TIME ZONE 'Asia/Tashkent')::date BETWEEN starts_on AND ends_on`,
      );
    if (filter.active === false)
      where.push(
        `(revoked_at IS NOT NULL OR (now() AT TIME ZONE 'Asia/Tashkent')::date NOT BETWEEN starts_on AND ends_on)`,
      );
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const totals = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM user_delegations ${whereSql}`,
      params,
    );
    const total = Number(totals[0]?.count ?? 0);
    params.push(filter.limit);
    const limitIdx = params.length;
    params.push((filter.page - 1) * filter.limit);
    const offsetIdx = params.length;
    const items = await this.db.query<DelegationRow[]>(
      `SELECT ${COLUMNS} FROM user_delegations
       ${whereSql} ORDER BY created_at DESC LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params,
    );
    return { items, total };
  }

  /** Revoke in the caller's transaction (no-op if already revoked). */
  async revoke(tx: Sql, id: string, revokedBy: string): Promise<void> {
    await tx.query(
      `UPDATE user_delegations SET revoked_at = now(), revoked_by = $2
        WHERE id = $1 AND revoked_at IS NULL`,
      [id, revokedBy],
    );
  }

  /** How many of the given ids are real users (existence check for create). */
  async countUsers(ids: string[]): Promise<number> {
    const rows = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM users WHERE id = ANY($1::uuid[])`,
      [ids],
    );
    return Number(rows[0]?.count ?? 0);
  }
}
