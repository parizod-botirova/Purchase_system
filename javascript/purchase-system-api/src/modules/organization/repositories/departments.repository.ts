import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type {
  DepartmentRow,
  PositionWithHolderRow,
} from '../entities/organization.entity.js';

export interface DepartmentFields {
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
  description_uz: string | null;
  description_ru: string | null;
  description_en: string | null;
}

const DEPT_COLUMNS = `id, slug, name_uz, name_ru, name_en,
  description_uz, description_ru, description_en, is_active, created_at, updated_at`;

/** Departments and, for a card, their positions with the current holder. */
@Injectable()
export class DepartmentsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async stats(): Promise<{ total: number; active: number; inactive: number }> {
    const rows = await this.db.query<{ total: number; active: number; inactive: number }[]>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE is_active)::int AS active,
              count(*) FILTER (WHERE NOT is_active)::int AS inactive
         FROM departments`,
    );
    return rows[0] ?? { total: 0, active: 0, inactive: 0 };
  }

  async list(filter: {
    search?: string;
    isActive?: boolean;
    sort?: string;
    order?: string;
    page: number;
    limit: number;
  }): Promise<{ items: DepartmentRow[]; total: number }> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.isActive !== undefined) {
      params.push(filter.isActive);
      where.push(`is_active = $${params.length}`);
    }
    if (filter.search) {
      params.push(`%${filter.search}%`);
      const i = params.length;
      where.push(`(name_uz ILIKE $${i} OR name_ru ILIKE $${i} OR name_en ILIKE $${i} OR slug ILIKE $${i})`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const totals = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM departments ${whereSql}`,
      params,
    );
    const total = Number(totals[0]?.count ?? 0);
    params.push(filter.limit);
    const limitIdx = params.length;
    params.push((filter.page - 1) * filter.limit);
    const offsetIdx = params.length;
    const sortCols: Record<string, string> = {
      name_uz: 'name_uz',
      slug: 'slug',
      created_at: 'created_at',
    };
    const sortSql = `${sortCols[filter.sort ?? 'name_uz'] ?? 'name_uz'} ${filter.order === 'desc' ? 'DESC' : 'ASC'}`;
    const items = await this.db.query<DepartmentRow[]>(
      `SELECT ${DEPT_COLUMNS} FROM departments ${whereSql}
        ORDER BY ${sortSql} LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params,
    );
    return { items, total };
  }

  async findBySlug(slug: string): Promise<DepartmentRow | null> {
    const rows = await this.db.query<DepartmentRow[]>(
      `SELECT ${DEPT_COLUMNS} FROM departments WHERE slug = $1`,
      [slug],
    );
    return rows[0] ?? null;
  }

  async findById(id: string): Promise<DepartmentRow | null> {
    const rows = await this.db.query<DepartmentRow[]>(
      `SELECT ${DEPT_COLUMNS} FROM departments WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** The department's positions with their type code and current active holder. */
  async positionsOf(departmentId: string): Promise<PositionWithHolderRow[]> {
    return this.db.query<PositionWithHolderRow[]>(
      `SELECT p.id, p.department_id, p.position_type_id, p.name_uz, p.name_ru, p.name_en,
              p.is_head, p.is_active, pt.code AS type_code,
              u.id AS holder_user_id, u.number AS holder_number
         FROM positions p
         JOIN position_types pt ON pt.id = p.position_type_id
         LEFT JOIN users u ON u.position_id = p.id AND u.status = 'active'
        WHERE p.department_id = $1
        ORDER BY p.is_head DESC, p.name_uz`,
      [departmentId],
    );
  }

  async slugTaken(slug: string): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM departments WHERE slug = $1 LIMIT 1`,
      [slug],
    );
    return rows.length > 0;
  }

  async create(
    tx: Sql,
    input: { slug: string } & DepartmentFields,
  ): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO departments (slug, name_uz, name_ru, name_en, description_uz, description_ru, description_en)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        input.slug,
        input.name_uz,
        input.name_ru,
        input.name_en,
        input.description_uz,
        input.description_ru,
        input.description_en,
      ],
    );
    return rows[0].id;
  }

  /** Patch names/description (never the slug) in the caller's transaction. */
  async update(tx: Sql, id: string, fields: DepartmentFields): Promise<void> {
    await tx.query(
      `UPDATE departments
          SET name_uz = COALESCE($2, name_uz),
              name_ru = COALESCE($3, name_ru),
              name_en = COALESCE($4, name_en),
              description_uz = COALESCE($5, description_uz),
              description_ru = COALESCE($6, description_ru),
              description_en = COALESCE($7, description_en),
              updated_at = now()
        WHERE id = $1`,
      [id, fields.name_uz, fields.name_ru, fields.name_en,
        fields.description_uz, fields.description_ru, fields.description_en],
    );
  }

  async setActive(tx: Sql, id: string, isActive: boolean): Promise<void> {
    await tx.query(
      `UPDATE departments SET is_active = $2, updated_at = now() WHERE id = $1`,
      [id, isActive],
    );
  }

  /** True if any active user holds a position in the department. */
  async hasActiveUsers(departmentId: string): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM users u
         JOIN positions p ON p.id = u.position_id
        WHERE p.department_id = $1 AND u.status = 'active' LIMIT 1`,
      [departmentId],
    );
    return rows.length > 0;
  }
}
