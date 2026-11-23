import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { NotificationKind, NotificationRow } from '../entities/notification.entity.js';

const ROW_COLUMNS = `id, kind, entity_type, entity_id, params, is_read, read_at, created_at`;

export interface RecipientQuery {
  permission: string;
  departmentId?: string | null;
  excludeUserId?: string | null;
}

export interface InsertNotification {
  recipientIds: string[];
  kind: NotificationKind;
  entityType: string | null;
  entityId: string | null;
  params: Record<string, unknown>;
}

/** The own-scoped feed + the fan-out inserts. Writes never read an `UPDATE … RETURNING`
 * (unreliable with TypeORM); counts come from a prior `SELECT`. */
@Injectable()
export class NotificationsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async list(
    userId: string,
    unread: boolean | undefined,
    page: number,
    limit: number,
  ): Promise<{ items: NotificationRow[]; total: number }> {
    const unreadSql = unread ? 'AND is_read = false' : '';
    const totals = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM notifications WHERE user_id = $1 ${unreadSql}`,
      [userId],
    );
    const total = Number(totals[0]?.count ?? 0);
    const items = await this.db.query<NotificationRow[]>(
      `SELECT ${ROW_COLUMNS} FROM notifications WHERE user_id = $1 ${unreadSql}
        ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
      [userId, limit, (page - 1) * limit],
    );
    return { items, total };
  }

  async unreadCount(userId: string): Promise<number> {
    const rows = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = false`,
      [userId],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async findOwn(userId: string, id: string): Promise<NotificationRow | null> {
    const rows = await this.db.query<NotificationRow[]>(
      `SELECT ${ROW_COLUMNS} FROM notifications WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  /** Mark one row read (idempotent — already-read rows are untouched). */
  async markRead(userId: string, id: string): Promise<void> {
    await this.db.query(
      `UPDATE notifications SET is_read = true, read_at = now()
        WHERE id = $1 AND user_id = $2 AND is_read = false`,
      [id, userId],
    );
  }

  /** Mark every unread row of the user read. The count is taken by `unreadCount` first. */
  async markAllRead(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE notifications SET is_read = true, read_at = now()
        WHERE user_id = $1 AND is_read = false`,
      [userId],
    );
  }

  /** Insert one row per recipient in the caller's transaction; returns the new ids. */
  async insertForRecipients(tx: Sql, input: InsertNotification): Promise<string[]> {
    if (input.recipientIds.length === 0) return [];
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO notifications (user_id, kind, entity_type, entity_id, params)
       SELECT r, $2, $3, $4, $5::jsonb FROM unnest($1::uuid[]) r
       RETURNING id`,
      [
        input.recipientIds,
        input.kind,
        input.entityType,
        input.entityId,
        JSON.stringify(input.params),
      ],
    );
    return rows.map((r) => r.id);
  }

  /** Active users holding `permission` directly or via an active delegation, optionally
   * narrowed to a department (the user's position's department) and excluding one user. */
  async resolveRecipients(tx: Sql, q: RecipientQuery): Promise<string[]> {
    const params: unknown[] = [q.permission];
    const deptIdx = q.departmentId ? (params.push(q.departmentId), params.length) : null;
    const exclIdx = q.excludeUserId ? (params.push(q.excludeUserId), params.length) : null;
    const deptJoin = deptIdx
      ? `JOIN positions pos ON pos.id = u.position_id AND pos.department_id = $${deptIdx}`
      : '';
    const exclSql = exclIdx ? `AND cand.id <> $${exclIdx}` : '';
    const rows = await tx.query<{ id: string }[]>(
      `WITH holders AS (
         SELECT u.id
           FROM users u
           JOIN user_roles ur ON ur.user_id = u.id
           JOIN role_permissions rp ON rp.role_id = ur.role_id
           ${deptJoin}
          WHERE rp.permission_code = $1 AND u.status = 'active'
         UNION
         SELECT u.id
           FROM user_delegations d
           JOIN users grantor ON grantor.id = d.user_id
           JOIN user_roles ur ON ur.user_id = grantor.id
           JOIN role_permissions rp ON rp.role_id = ur.role_id
           JOIN users u ON u.id = d.delegate_id ${deptIdx ? `JOIN positions pos ON pos.id = u.position_id AND pos.department_id = $${deptIdx}` : ''}
          WHERE rp.permission_code = $1 AND u.status = 'active'
            AND d.revoked_at IS NULL
            AND (now() AT TIME ZONE 'Asia/Tashkent')::date BETWEEN d.starts_on AND d.ends_on
       )
       SELECT DISTINCT cand.id FROM holders cand WHERE true ${exclSql}`,
      params,
    );
    return rows.map((r) => r.id);
  }

  /** Of the given candidates, the ids who have switched this kind off. */
  async disabledFor(tx: Sql, userIds: string[], kind: string): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const rows = await tx.query<{ user_id: string }[]>(
      `SELECT user_id FROM notification_preferences
        WHERE kind = $1 AND in_app = false AND user_id = ANY($2::uuid[])`,
      [kind, userIds],
    );
    return new Set(rows.map((r) => r.user_id));
  }

  /** The user's stored preference rows (missing kinds default to enabled in the service). */
  async getPreferences(userId: string): Promise<{ kind: string; in_app: boolean }[]> {
    return this.db.query<{ kind: string; in_app: boolean }[]>(
      `SELECT kind, in_app FROM notification_preferences WHERE user_id = $1`,
      [userId],
    );
  }

  async upsertPreferences(
    userId: string,
    prefs: { kind: string; in_app: boolean }[],
  ): Promise<void> {
    for (const p of prefs) {
      await this.db.query(
        `INSERT INTO notification_preferences (user_id, kind, in_app)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, kind) DO UPDATE SET in_app = EXCLUDED.in_app, updated_at = now()`,
        [userId, p.kind, p.in_app],
      );
    }
  }
}
