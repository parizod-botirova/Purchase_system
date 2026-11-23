import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type {
  AuthRecord,
  RoleSummary,
  UserListRow,
  UserProfileRow,
  UserRow,
  UserSettingsRow,
} from '../entities/user.entity.js';

/** The user's E-IMZO signature metadata row (dates as `YYYY-MM-DD`). */
export interface SignatureRow {
  serial_number: string;
  full_name: string;
  tin: string;
  pinfl: string;
  valid_from: string;
  valid_to: string;
}

/** Reads and auth-related writes for the users table group. */
@Injectable()
export class UsersRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  /** Sign-in lookup by user number (joins security). Null for an unknown number. */
  async findAuthByNumber(number: string): Promise<AuthRecord | null> {
    const rows = await this.db.query<AuthRecord[]>(
      `SELECT u.id, u.number, u.status, s.password_hash, s.must_change_password,
              s.temp_password_expires_at, s.failed_sign_in_count, s.locked_until
       FROM users u JOIN user_security s ON s.user_id = u.id
       WHERE u.number = $1`,
      [number],
    );
    return rows[0] ?? null;
  }

  async findById(id: string): Promise<UserRow | null> {
    const rows = await this.db.query<UserRow[]>(
      `SELECT id, number, status, position_id, created_at, updated_at, version
       FROM users WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async mustChangePassword(userId: string): Promise<boolean> {
    const rows = await this.db.query<{ must_change_password: boolean }[]>(
      `SELECT must_change_password FROM user_security WHERE user_id = $1`,
      [userId],
    );
    return rows[0]?.must_change_password ?? false;
  }

  async profileOf(userId: string): Promise<UserProfileRow | null> {
    const rows = await this.db.query<UserProfileRow[]>(
      `SELECT user_id, last_name, first_name, middle_name, phone, email
       FROM user_profiles WHERE user_id = $1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async settingsOf(userId: string): Promise<UserSettingsRow | null> {
    const rows = await this.db.query<UserSettingsRow[]>(
      `SELECT user_id, locale FROM user_settings WHERE user_id = $1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async rolesOf(userId: string): Promise<RoleSummary[]> {
    return this.db.query<RoleSummary[]>(
      `SELECT r.code, r.id_prefix, r.name_uz, r.name_ru, r.name_en
       FROM user_roles ur JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = $1 ORDER BY r.code`,
      [userId],
    );
  }

  /** Effective permission codes: the user's own roles' grants, plus the grants of any
   * active delegator's roles (today in Asia/Tashkent, not revoked). */
  async effectivePermissions(userId: string): Promise<string[]> {
    const rows = await this.db.query<{ permission_code: string }[]>(
      `SELECT rp.permission_code
         FROM user_roles ur
         JOIN role_permissions rp ON rp.role_id = ur.role_id
        WHERE ur.user_id = $1
       UNION
       SELECT rp.permission_code
         FROM user_delegations d
         JOIN user_roles ur ON ur.user_id = d.user_id
         JOIN role_permissions rp ON rp.role_id = ur.role_id
        WHERE d.delegate_id = $1
          AND d.revoked_at IS NULL
          AND (now() AT TIME ZONE 'Asia/Tashkent')::date BETWEEN d.starts_on AND d.ends_on`,
      [userId],
    );
    return rows.map((r) => r.permission_code);
  }

  // --- lockout / sign-in bookkeeping ---

  async recordSuccessfulSignIn(
    userId: string,
    ip: string | null,
    sql: Sql = this.db,
  ): Promise<void> {
    await sql.query(
      `UPDATE user_security
          SET failed_sign_in_count = 0, locked_until = NULL,
              last_sign_in_at = now(), last_sign_in_ip = $2
        WHERE user_id = $1`,
      [userId, ip],
    );
  }

  /** Increment and return the new consecutive-failure count. Done as UPDATE then SELECT:
   * TypeORM's query() return shape for `UPDATE ... RETURNING` is not a reliable rows array,
   * so the count is read back with a plain SELECT. */
  async incrementFailure(userId: string): Promise<number> {
    await this.db.query(
      `UPDATE user_security SET failed_sign_in_count = failed_sign_in_count + 1
        WHERE user_id = $1`,
      [userId],
    );
    const rows = await this.db.query<{ failed_sign_in_count: number }[]>(
      `SELECT failed_sign_in_count FROM user_security WHERE user_id = $1`,
      [userId],
    );
    return Number(rows[0]?.failed_sign_in_count ?? 0);
  }

  async lockUntil(
    userId: string,
    until: Date,
    sql: Sql = this.db,
  ): Promise<void> {
    await sql.query(
      `UPDATE user_security SET locked_until = $2 WHERE user_id = $1`,
      [userId, until],
    );
  }

  // --- password change (run inside the caller's transaction) ---

  async setPassword(
    tx: Sql,
    userId: string,
    passwordHash: string,
    mustChange: boolean,
  ): Promise<void> {
    await tx.query(
      `UPDATE user_security
          SET password_hash = $2, must_change_password = $3,
              password_changed_at = now(), temp_password_expires_at = NULL
        WHERE user_id = $1`,
      [userId, passwordHash, mustChange],
    );
  }

  async recentPasswordHashes(userId: string, limit: number): Promise<string[]> {
    const rows = await this.db.query<{ password_hash: string }[]>(
      `SELECT password_hash FROM password_history
        WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, limit],
    );
    return rows.map((r) => r.password_hash);
  }

  async addPasswordHistory(
    tx: Sql,
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await tx.query(
      `INSERT INTO password_history (user_id, password_hash) VALUES ($1, $2)`,
      [userId, passwordHash],
    );
  }

  async updateLocale(userId: string, locale: string): Promise<void> {
    await this.db.query(
      `INSERT INTO user_settings (user_id, locale) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET locale = EXCLUDED.locale, updated_at = now()`,
      [userId, locale],
    );
  }

  /** The user's E-IMZO signature metadata, or null. */
  async getSignature(userId: string): Promise<SignatureRow | null> {
    const rows = await this.db.query<SignatureRow[]>(
      `SELECT serial_number, full_name, tin, pinfl,
              valid_from::text AS valid_from, valid_to::text AS valid_to
         FROM user_signatures WHERE user_id = $1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async upsertSignature(userId: string, f: SignatureRow): Promise<void> {
    await this.db.query(
      `INSERT INTO user_signatures
         (user_id, serial_number, full_name, tin, pinfl, valid_from, valid_to)
       VALUES ($1, $2, $3, $4, $5, $6::date, $7::date)
       ON CONFLICT (user_id) DO UPDATE
         SET serial_number = EXCLUDED.serial_number, full_name = EXCLUDED.full_name,
             tin = EXCLUDED.tin, pinfl = EXCLUDED.pinfl, valid_from = EXCLUDED.valid_from,
             valid_to = EXCLUDED.valid_to, updated_at = now()`,
      [userId, f.serial_number, f.full_name, f.tin, f.pinfl, f.valid_from, f.valid_to],
    );
  }

  async deleteSignature(userId: string): Promise<void> {
    await this.db.query(`DELETE FROM user_signatures WHERE user_id = $1`, [userId]);
  }

  /** Self-service profile edit (`PATCH /auth/me`): upsert the editable personal fields only.
   * Position, status and roles are not touched here — those are the admin path. */
  async updateOwnProfile(
    userId: string,
    fields: {
      last_name: string;
      first_name: string;
      middle_name: string | null;
      phone: string | null;
      email: string | null;
    },
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO user_profiles (user_id, last_name, first_name, middle_name, phone, email)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id) DO UPDATE
         SET last_name = EXCLUDED.last_name, first_name = EXCLUDED.first_name,
             middle_name = EXCLUDED.middle_name, phone = EXCLUDED.phone, email = EXCLUDED.email,
             updated_at = now()`,
      [userId, fields.last_name, fields.first_name, fields.middle_name, fields.phone, fields.email],
    );
  }

  // --- admin (FEAT-01 slice 4) ---

  async stats(): Promise<{ total: number; active: number; inactive: number }> {
    const rows = await this.db.query<{ total: number; active: number; inactive: number }[]>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'active')::int AS active,
              count(*) FILTER (WHERE status = 'inactive')::int AS inactive
         FROM users`,
    );
    return rows[0] ?? { total: 0, active: 0, inactive: 0 };
  }

  async list(filter: {
    status?: string;
    roleCode?: string;
    search?: string;
    sort?: string;
    order?: string;
    page: number;
    limit: number;
  }): Promise<{ items: UserListRow[]; total: number }> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.status) {
      params.push(filter.status);
      where.push(`u.status = $${params.length}`);
    }
    if (filter.roleCode) {
      params.push(filter.roleCode);
      where.push(
        `EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                  WHERE ur.user_id = u.id AND r.code = $${params.length})`,
      );
    }
    if (filter.search) {
      params.push(`%${filter.search}%`);
      const i = params.length;
      where.push(
        `(u.number ILIKE $${i} OR p.last_name ILIKE $${i} OR p.first_name ILIKE $${i})`,
      );
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const totals = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM users u
         LEFT JOIN user_profiles p ON p.user_id = u.id ${whereSql}`,
      params,
    );
    const total = Number(totals[0]?.count ?? 0);
    params.push(filter.limit);
    const limitIdx = params.length;
    params.push((filter.page - 1) * filter.limit);
    const offsetIdx = params.length;
    const sortCols: Record<string, string> = {
      number: 'u.number',
      created_at: 'u.created_at',
      status: 'u.status',
    };
    const sortCol = sortCols[filter.sort ?? 'created_at'] ?? 'u.created_at';
    const sortSql = `${sortCol} ${filter.order === 'asc' ? 'ASC' : 'DESC'}`;
    const items = await this.db.query<UserListRow[]>(
      `SELECT u.id, u.number, u.status, u.created_at,
              CASE WHEN p.user_id IS NULL THEN NULL ELSE json_build_object(
                'last_name', p.last_name, 'first_name', p.first_name, 'middle_name', p.middle_name
              ) END AS profile,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', r.id, 'code', r.code,
                  'name_uz', r.name_uz, 'name_ru', r.name_ru, 'name_en', r.name_en
                ) ORDER BY r.code)
                FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                WHERE ur.user_id = u.id
              ), '[]'::json) AS roles
         FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
         ${whereSql} ORDER BY ${sortSql} LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params,
    );
    return { items, total };
  }

  /** Create the user and its one-to-one rows in the caller's transaction. */
  async createUser(
    tx: Sql,
    input: {
      number: string;
      roleId: string;
      positionId: string;
      lastName: string;
      firstName: string;
      middleName: string | null;
      phone: string | null;
      email: string | null;
      locale: string;
      passwordHash: string;
      tempExpiresAt: Date;
      createdBy: string | null;
    },
  ): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO users (number, status, position_id, created_by)
       VALUES ($1, 'active', $2, $3) RETURNING id`,
      [input.number, input.positionId, input.createdBy],
    );
    const id = rows[0].id;
    await tx.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $3)`,
      [id, input.roleId, input.createdBy],
    );
    await tx.query(
      `INSERT INTO user_profiles (user_id, last_name, first_name, middle_name, phone, email)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, input.lastName, input.firstName, input.middleName, input.phone, input.email],
    );
    await tx.query(`INSERT INTO user_settings (user_id, locale) VALUES ($1, $2)`, [
      id,
      input.locale,
    ]);
    await tx.query(
      `INSERT INTO user_security (user_id, password_hash, must_change_password, temp_password_expires_at)
       VALUES ($1, $2, true, $3)`,
      [id, input.passwordHash, input.tempExpiresAt],
    );
    return id;
  }

  /** Replace the profile, guarded by the optimistic-lock version. Reads the current version
   * under a row lock (SELECT ... FOR UPDATE returns a reliable rows array), compares it, and
   * only then writes. False = version mismatch. */
  async updateProfile(
    id: string,
    expectedVersion: number,
    positionId: string,
    fields: {
      last_name: string;
      first_name: string;
      middle_name: string | null;
      phone: string | null;
      email: string | null;
    },
  ): Promise<boolean> {
    const runner = this.db.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      const rows = (await runner.query(
        `SELECT version FROM users WHERE id = $1 FOR UPDATE`,
        [id],
      )) as { version: number }[];
      if (rows.length === 0 || Number(rows[0].version) !== expectedVersion) {
        await runner.rollbackTransaction();
        return false;
      }
      await runner.query(
        `UPDATE users SET position_id = $2, version = version + 1, updated_at = now() WHERE id = $1`,
        [id, positionId],
      );
      await runner.query(
        `UPDATE user_profiles
            SET last_name = $2, first_name = $3, middle_name = $4, phone = $5, email = $6, updated_at = now()
          WHERE user_id = $1`,
        [id, fields.last_name, fields.first_name, fields.middle_name, fields.phone, fields.email],
      );
      await runner.commitTransaction();
      return true;
    } catch (err) {
      await runner.rollbackTransaction();
      throw err;
    } finally {
      await runner.release();
    }
  }

  async setStatus(
    id: string,
    status: 'active' | 'inactive',
    reason: string | null,
    actorId: string,
    sql: Sql = this.db,
  ): Promise<void> {
    if (status === 'inactive') {
      await sql.query(
        `UPDATE users SET status = 'inactive', deactivation_reason = $2,
              deactivated_at = now(), deactivated_by = $3, version = version + 1, updated_at = now()
          WHERE id = $1`,
        [id, reason, actorId],
      );
    } else {
      await sql.query(
        `UPDATE users SET status = 'active', deactivation_reason = NULL,
              deactivated_at = NULL, deactivated_by = NULL, version = version + 1, updated_at = now()
          WHERE id = $1`,
        [id],
      );
    }
  }

  /** Replace the user's roles in the caller's transaction. */
  async setRoles(
    tx: Sql,
    userId: string,
    roleIds: string[],
    assignedBy: string,
  ): Promise<void> {
    await tx.query(`DELETE FROM user_roles WHERE user_id = $1`, [userId]);
    for (const roleId of roleIds) {
      await tx.query(
        `INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $3)`,
        [userId, roleId, assignedBy],
      );
    }
    await tx.query(
      `UPDATE users SET version = version + 1, updated_at = now() WHERE id = $1`,
      [userId],
    );
  }

  async resetPassword(
    tx: Sql,
    userId: string,
    passwordHash: string,
    tempExpiresAt: Date,
    resetBy: string,
  ): Promise<void> {
    await tx.query(
      `UPDATE user_security
          SET password_hash = $2, must_change_password = true,
              temp_password_expires_at = $3, password_reset_by = $4,
              failed_sign_in_count = 0, locked_until = NULL
        WHERE user_id = $1`,
      [userId, passwordHash, tempExpiresAt, resetBy],
    );
  }

  /** Active users holding org_admin, optionally excluding one user. */
  async countActiveAdmins(excludeUserId?: string): Promise<number> {
    const rows = await this.db.query<{ count: number }[]>(
      `SELECT count(DISTINCT u.id)::int AS count
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles r ON r.id = ur.role_id
        WHERE r.code = 'org_admin' AND u.status = 'active'
          AND ($1::uuid IS NULL OR u.id <> $1)`,
      [excludeUserId ?? null],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async hasRoleCode(userId: string, code: string): Promise<boolean> {
    const rows = await this.db.query<{ user_id: string }[]>(
      `SELECT ur.user_id FROM user_roles ur JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = $1 AND r.code = $2`,
      [userId, code],
    );
    return rows.length > 0;
  }

  // --- positions (FEAT-02; raw SQL on the organization tables) ---

  async positionInfo(positionId: string): Promise<{
    id: string;
    is_active: boolean;
    is_head: boolean;
    department_id: string;
  } | null> {
    const rows = await this.db.query<
      { id: string; is_active: boolean; is_head: boolean; department_id: string }[]
    >(
      `SELECT id, is_active, is_head, department_id FROM positions WHERE id = $1`,
      [positionId],
    );
    return rows[0] ?? null;
  }

  async positionActiveHolderCount(
    positionId: string,
    excludeUserId: string | null = null,
  ): Promise<number> {
    const rows = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM users
        WHERE position_id = $1 AND status = 'active' AND ($2::uuid IS NULL OR id <> $2)`,
      [positionId, excludeUserId],
    );
    return Number(rows[0]?.count ?? 0);
  }

  /** The user's position + department for /auth/me (null until a position is assigned). */
  async positionWithDepartment(
    positionId: string,
  ): Promise<Record<string, unknown> | null> {
    const rows = await this.db.query<Record<string, unknown>[]>(
      `SELECT p.id AS position_id, p.name_uz AS position_name_uz, p.name_ru AS position_name_ru,
              p.name_en AS position_name_en, p.is_head,
              d.id AS department_id, d.slug AS department_slug,
              d.name_uz AS department_name_uz, d.name_ru AS department_name_ru, d.name_en AS department_name_en
         FROM positions p JOIN departments d ON d.id = p.department_id
        WHERE p.id = $1`,
      [positionId],
    );
    return rows[0] ?? null;
  }

  /** The department id of the user's position (resolves the `:own_department` scope). */
  async departmentOfUser(userId: string): Promise<string | null> {
    const rows = await this.db.query<{ id: string }[]>(
      `SELECT d.id FROM users u
         JOIN positions p ON p.id = u.position_id
         JOIN departments d ON d.id = p.department_id
        WHERE u.id = $1`,
      [userId],
    );
    return rows[0]?.id ?? null;
  }
}
