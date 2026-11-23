import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { RevokeReason, UserSessionRow } from '../entities/session.entity.js';

export interface NewSession {
  userId: string;
  refreshTokenHash: string;
  familyId: string;
  expiresAt: Date;
  ip: string | null;
  userAgent: string | null;
}

/** One active session, as the self-service `GET /auth/sessions` list returns it. */
export interface ActiveSessionRow {
  id: string;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
  last_used_at: string | null;
}

/** Refresh-token sessions: create, look up by hash, rotate, and revoke. */
@Injectable()
export class SessionsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async create(session: NewSession, sql: Sql = this.db): Promise<string> {
    const rows = await sql.query<{ id: string }[]>(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, family_id, ip, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        session.userId,
        session.refreshTokenHash,
        session.familyId,
        session.ip,
        session.userAgent,
        session.expiresAt,
      ],
    );
    return rows[0].id;
  }

  /** The session for a refresh-token hash, whatever its state (caller checks validity). */
  async findByHash(hash: string): Promise<UserSessionRow | null> {
    const rows = await this.db.query<UserSessionRow[]>(
      `SELECT id, user_id, refresh_token_hash, family_id, expires_at, revoked_at, revoke_reason
       FROM user_sessions WHERE refresh_token_hash = $1`,
      [hash],
    );
    return rows[0] ?? null;
  }

  /** True when the session exists, is not revoked, and has not expired. */
  async isActive(sessionId: string): Promise<boolean> {
    const rows = await this.db.query<{ id: string }[]>(
      `SELECT id FROM user_sessions
        WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()`,
      [sessionId],
    );
    return rows.length > 0;
  }

  async revoke(sessionId: string, reason: RevokeReason): Promise<void> {
    await this.db.query(
      `UPDATE user_sessions SET revoked_at = now(), revoke_reason = $2
        WHERE id = $1 AND revoked_at IS NULL`,
      [sessionId, reason],
    );
  }

  async revokeFamily(familyId: string, reason: RevokeReason): Promise<void> {
    await this.db.query(
      `UPDATE user_sessions SET revoked_at = now(), revoke_reason = $2
        WHERE family_id = $1 AND revoked_at IS NULL`,
      [familyId, reason],
    );
  }

  async revokeAllForUser(userId: string, reason: RevokeReason): Promise<void> {
    await this.db.query(
      `UPDATE user_sessions SET revoked_at = now(), revoke_reason = $2
        WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId, reason],
    );
  }

  async revokeOthersForUser(
    userId: string,
    keepSessionId: string,
    reason: RevokeReason,
  ): Promise<void> {
    await this.db.query(
      `UPDATE user_sessions SET revoked_at = now(), revoke_reason = $3
        WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
      [userId, keepSessionId, reason],
    );
  }

  /** Active (not revoked, not expired) sessions of one user, most recently used first. */
  async listActiveForUser(userId: string): Promise<ActiveSessionRow[]> {
    return this.db.query<ActiveSessionRow[]>(
      `SELECT id, host(ip) AS ip, user_agent, created_at, last_used_at
         FROM user_sessions
        WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
        ORDER BY last_used_at DESC NULLS LAST, created_at DESC`,
      [userId],
    );
  }

  /** Revoke one session that belongs to the user. False when no such active session exists. */
  async revokeForUser(
    userId: string,
    sessionId: string,
    reason: RevokeReason,
  ): Promise<boolean> {
    const rows = await this.db.query<{ id: string }[]>(
      `SELECT id FROM user_sessions
        WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
      [sessionId, userId],
    );
    if (rows.length === 0) return false;
    await this.db.query(
      `UPDATE user_sessions SET revoked_at = now(), revoke_reason = $3
        WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
      [sessionId, userId, reason],
    );
    return true;
  }

  /** Rotate a session atomically: revoke the old row and create a new one in the same
   * family. Returns the new session id. */
  async rotate(oldSessionId: string, next: NewSession): Promise<string> {
    return this.db.transaction(async (tx) => {
      await tx.query(
        `UPDATE user_sessions SET revoked_at = now(), revoke_reason = 'rotated'
          WHERE id = $1 AND revoked_at IS NULL`,
        [oldSessionId],
      );
      const rows = await tx.query<{ id: string }[]>(
        `INSERT INTO user_sessions (user_id, refresh_token_hash, family_id, ip, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [
          next.userId,
          next.refreshTokenHash,
          next.familyId,
          next.ip,
          next.userAgent,
          next.expiresAt,
        ],
      );
      return rows[0].id;
    });
  }
}
