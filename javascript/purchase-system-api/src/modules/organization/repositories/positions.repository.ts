import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type {
  PositionRow,
  PositionTypeRow,
} from '../entities/organization.entity.js';

export interface PositionTypeFields {
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
  is_active: boolean | null;
}

export interface PositionFields {
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
  is_active: boolean | null;
}

/** Position types (shared catalog) and positions (seats in a department). */
@Injectable()
export class PositionsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  // --- position types ---

  async listTypes(): Promise<PositionTypeRow[]> {
    return this.db.query<PositionTypeRow[]>(
      `SELECT id, code, name_uz, name_ru, name_en, is_active
         FROM position_types ORDER BY code`,
    );
  }

  async findTypeById(id: string): Promise<PositionTypeRow | null> {
    const rows = await this.db.query<PositionTypeRow[]>(
      `SELECT id, code, name_uz, name_ru, name_en, is_active FROM position_types WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async typeCodeTaken(code: string): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM position_types WHERE code = $1 LIMIT 1`,
      [code],
    );
    return rows.length > 0;
  }

  async createType(
    tx: Sql,
    input: { code: string; name_uz: string; name_ru: string | null; name_en: string | null },
  ): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO position_types (code, name_uz, name_ru, name_en)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [input.code, input.name_uz, input.name_ru, input.name_en],
    );
    return rows[0].id;
  }

  async updateType(tx: Sql, id: string, fields: PositionTypeFields): Promise<void> {
    await tx.query(
      `UPDATE position_types
          SET name_uz = COALESCE($2, name_uz),
              name_ru = COALESCE($3, name_ru),
              name_en = COALESCE($4, name_en),
              is_active = COALESCE($5, is_active),
              updated_at = now()
        WHERE id = $1`,
      [id, fields.name_uz, fields.name_ru, fields.name_en, fields.is_active],
    );
  }

  // --- positions ---

  async findById(id: string): Promise<PositionRow | null> {
    const rows = await this.db.query<PositionRow[]>(
      `SELECT id, department_id, position_type_id, name_uz, name_ru, name_en, is_head, is_active
         FROM positions WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** True when the department already has an active head position (optionally excluding one). */
  async activeHeadExists(
    departmentId: string,
    exceptId: string | null = null,
  ): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM positions
        WHERE department_id = $1 AND is_head AND is_active
          AND ($2::uuid IS NULL OR id <> $2) LIMIT 1`,
      [departmentId, exceptId],
    );
    return rows.length > 0;
  }

  async create(
    tx: Sql,
    input: {
      departmentId: string;
      positionTypeId: string;
      name_uz: string;
      name_ru: string | null;
      name_en: string | null;
      is_head: boolean;
    },
  ): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO positions (department_id, position_type_id, name_uz, name_ru, name_en, is_head)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        input.departmentId,
        input.positionTypeId,
        input.name_uz,
        input.name_ru,
        input.name_en,
        input.is_head,
      ],
    );
    return rows[0].id;
  }

  async update(tx: Sql, id: string, fields: PositionFields): Promise<void> {
    await tx.query(
      `UPDATE positions
          SET name_uz = COALESCE($2, name_uz),
              name_ru = COALESCE($3, name_ru),
              name_en = COALESCE($4, name_en),
              is_active = COALESCE($5, is_active),
              updated_at = now()
        WHERE id = $1`,
      [id, fields.name_uz, fields.name_ru, fields.name_en, fields.is_active],
    );
  }

  /** Active users currently holding the position (optionally excluding one). */
  async activeHolderCount(
    positionId: string,
    excludeUserId: string | null = null,
  ): Promise<number> {
    const rows = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM users
        WHERE position_id = $1 AND status = 'active'
          AND ($2::uuid IS NULL OR id <> $2)`,
      [positionId, excludeUserId],
    );
    return Number(rows[0]?.count ?? 0);
  }
}
