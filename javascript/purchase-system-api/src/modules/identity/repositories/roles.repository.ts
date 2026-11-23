import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';

export interface RoleRow {
  id: string;
  code: string;
  id_prefix: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  is_system: boolean;
  requires_head_position: boolean;
  is_read_only: boolean;
}

/** A role plus the codes of its granted permissions. */
export interface RoleWithPermissions extends RoleRow {
  permissions: string[];
}

export interface PermissionCatalogRow {
  code: string;
  module: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
}

export interface CreateRoleInput {
  code: string;
  id_prefix: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  copied_from_role_id: string | null;
  createdBy: string | null;
}

export interface UpdateRoleFields {
  code: string | null;
  id_prefix: string | null;
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
}

const ROLE_COLUMNS = `r.id, r.code, r.id_prefix, r.name_uz, r.name_ru, r.name_en,
  r.is_system, r.requires_head_position, r.is_read_only`;

/** Roles, their grants, and the permission catalog (FEAT-01 slice 5). */
@Injectable()
export class RolesRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async findById(id: string): Promise<RoleRow | null> {
    const rows = await this.db.query<RoleRow[]>(
      `SELECT ${ROLE_COLUMNS} FROM roles r WHERE r.id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async existingIds(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db.query<{ id: string }[]>(
      `SELECT id FROM roles WHERE id = ANY($1::uuid[])`,
      [ids],
    );
    return rows.map((r) => r.id);
  }

  async codesForIds(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db.query<{ code: string }[]>(
      `SELECT code FROM roles WHERE id = ANY($1::uuid[])`,
      [ids],
    );
    return rows.map((r) => r.code);
  }

  /** All roles with their permission codes, ordered by code. */
  async listWithPermissions(): Promise<RoleWithPermissions[]> {
    return this.db.query<RoleWithPermissions[]>(
      `SELECT ${ROLE_COLUMNS},
              COALESCE(array_agg(rp.permission_code ORDER BY rp.permission_code)
                       FILTER (WHERE rp.permission_code IS NOT NULL), '{}') AS permissions
         FROM roles r
         LEFT JOIN role_permissions rp ON rp.role_id = r.id
        GROUP BY r.id
        ORDER BY r.code`,
    );
  }

  async findWithPermissions(id: string): Promise<RoleWithPermissions | null> {
    const rows = await this.db.query<RoleWithPermissions[]>(
      `SELECT ${ROLE_COLUMNS},
              COALESCE(array_agg(rp.permission_code ORDER BY rp.permission_code)
                       FILTER (WHERE rp.permission_code IS NOT NULL), '{}') AS permissions
         FROM roles r
         LEFT JOIN role_permissions rp ON rp.role_id = r.id
        WHERE r.id = $1
        GROUP BY r.id`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** The whole permission catalog, ordered by module then code. */
  async catalog(): Promise<PermissionCatalogRow[]> {
    return this.db.query<PermissionCatalogRow[]>(
      `SELECT code, module, name_uz, name_ru, name_en
         FROM permissions ORDER BY module, code`,
    );
  }

  /** True if a role with this code exists (optionally excluding one id). */
  async codeTaken(code: string, exceptId: string | null = null): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM roles
        WHERE code = $1 AND ($2::uuid IS NULL OR id <> $2) LIMIT 1`,
      [code, exceptId],
    );
    return rows.length > 0;
  }

  async lockedPermissionCodes(roleId: string): Promise<string[]> {
    const rows = await this.db.query<{ permission_code: string }[]>(
      `SELECT permission_code FROM role_permissions
        WHERE role_id = $1 AND is_locked = true`,
      [roleId],
    );
    return rows.map((r) => r.permission_code);
  }

  /** Of the given permission codes, the ones that do not exist in the catalog. */
  async missingPermissionCodes(codes: string[]): Promise<string[]> {
    if (codes.length === 0) return [];
    const rows = await this.db.query<{ code: string }[]>(
      `SELECT c AS code FROM unnest($1::text[]) c
        WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.code = c)`,
      [codes],
    );
    return rows.map((r) => r.code);
  }

  async isInUse(roleId: string): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM user_roles WHERE role_id = $1 LIMIT 1`,
      [roleId],
    );
    return rows.length > 0;
  }

  async userIdsWithRole(roleId: string): Promise<string[]> {
    const rows = await this.db.query<{ user_id: string }[]>(
      `SELECT user_id FROM user_roles WHERE role_id = $1`,
      [roleId],
    );
    return rows.map((r) => r.user_id);
  }

  /** Create a custom role in the caller's transaction, copying another role's grants once
   * when `copied_from_role_id` is given. Returns the new role id. */
  async create(tx: Sql, input: CreateRoleInput): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO roles (code, id_prefix, name_uz, name_ru, name_en, is_system, copied_from_role_id)
       VALUES ($1, $2, $3, $4, $5, false, $6) RETURNING id`,
      [
        input.code,
        input.id_prefix,
        input.name_uz,
        input.name_ru,
        input.name_en,
        input.copied_from_role_id,
      ],
    );
    const id = rows[0].id;
    if (input.copied_from_role_id) {
      await tx.query(
        `INSERT INTO role_permissions (role_id, permission_code, is_locked, granted_by)
         SELECT $1, permission_code, false, $2 FROM role_permissions WHERE role_id = $3`,
        [id, input.createdBy, input.copied_from_role_id],
      );
    }
    return id;
  }

  async update(tx: Sql, id: string, fields: UpdateRoleFields): Promise<void> {
    await tx.query(
      `UPDATE roles
          SET code = COALESCE($2, code),
              id_prefix = COALESCE($3, id_prefix),
              name_uz = COALESCE($4, name_uz),
              name_ru = COALESCE($5, name_ru),
              name_en = COALESCE($6, name_en),
              updated_at = now()
        WHERE id = $1`,
      [id, fields.code, fields.id_prefix, fields.name_uz, fields.name_ru, fields.name_en],
    );
  }

  async delete(tx: Sql, id: string): Promise<void> {
    await tx.query(`DELETE FROM role_permissions WHERE role_id = $1`, [id]);
    await tx.query(`DELETE FROM roles WHERE id = $1`, [id]);
  }

  /** Replace a role's grants, preserving the locked flag for the given locked codes. */
  async replacePermissions(
    tx: Sql,
    roleId: string,
    codes: string[],
    lockedCodes: string[],
    grantedBy: string,
  ): Promise<void> {
    await tx.query(`DELETE FROM role_permissions WHERE role_id = $1`, [roleId]);
    if (codes.length > 0) {
      await tx.query(
        `INSERT INTO role_permissions (role_id, permission_code, is_locked, granted_by)
         SELECT $1, c, (c = ANY($3::text[])), $4 FROM unnest($2::text[]) c`,
        [roleId, codes, lockedCodes, grantedBy],
      );
    }
  }

  /** True if any of the given roles requires a head position (FEAT-02). */
  async anyRequiresHeadPosition(roleIds: string[]): Promise<boolean> {
    if (roleIds.length === 0) return false;
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM roles WHERE id = ANY($1::uuid[]) AND requires_head_position LIMIT 1`,
      [roleIds],
    );
    return rows.length > 0;
  }

  /** True if the user currently holds any role that requires a head position. */
  async userHoldsHeadRequiringRole(userId: string): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM user_roles ur JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = $1 AND r.requires_head_position LIMIT 1`,
      [userId],
    );
    return rows.length > 0;
  }
}
