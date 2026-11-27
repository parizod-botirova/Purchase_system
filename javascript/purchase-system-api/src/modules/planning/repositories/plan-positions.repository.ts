import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { PlanPositionRow } from '../entities/planning.entity.js';
import { OVERDUE_SQL } from './plan-items.repository.js';

export interface CreatePlanPositionRow {
  number: string;
  plan_year_id: string;
  department_id: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  quantity: string | null;
  estimated_amount_minor: number;
  added_after_approval: boolean;
  created_by: string | null;
}

export interface UpdatePlanPositionFields {
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
  quantity: string | null;
  department_id: string | null;
  estimated_amount_minor: number | null;
}

const POS_COLUMNS = `id, number, plan_year_id, department_id, name_uz, name_ru, name_en, quantity,
  estimated_amount_minor::text AS estimated_amount_minor, status, added_after_approval,
  cancel_reason, created_by, approved_by, approved_at, created_at, updated_at`;

/** "This position has an overdue item" for the `overdue` filter (pp = the outer position). */
const OVERDUE_EXISTS = `EXISTS (SELECT 1 FROM plan_items pi
  JOIN plan_positions pp ON pp.id = pi.plan_position_id
  JOIN plan_years py ON py.id = pp.plan_year_id
  WHERE pi.plan_position_id = plan_positions.id AND ${OVERDUE_SQL})`;

/** "A purchase can start on one of this position's items now" — the same rules as
 * `PurchasesService.start`: approved position, year not closed, item open, no purchase other
 * than a stopped one, and not overdue (the General Director decides those first). */
const STARTABLE_EXISTS = `EXISTS (SELECT 1 FROM plan_items pi
  JOIN plan_positions pp ON pp.id = pi.plan_position_id
  JOIN plan_years py ON py.id = pp.plan_year_id
  WHERE pi.plan_position_id = plan_positions.id
    AND pp.status = 'approved' AND py.status <> 'closed' AND pi.status = 'open'
    AND NOT EXISTS (SELECT 1 FROM purchases sp WHERE sp.plan_item_id = pi.id AND sp.status <> 'stopped')
    AND NOT ${OVERDUE_SQL})`;

/** Plan positions: list/filter, create, draft edit, approve, cancel. */
@Injectable()
export class PlanPositionsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async stats(
    planYearId?: string,
    departmentId?: string,
  ): Promise<{ total: number; approved: number; draft: number; cancelled: number }> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (planYearId) {
      params.push(planYearId);
      where.push(`plan_year_id = $${params.length}`);
    }
    if (departmentId) {
      params.push(departmentId);
      where.push(`department_id = $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.db.query<
      { total: number; approved: number; draft: number; cancelled: number }[]
    >(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'approved')::int AS approved,
              count(*) FILTER (WHERE status = 'draft')::int AS draft,
              count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
         FROM plan_positions ${whereSql}`,
      params,
    );
    return rows[0] ?? { total: 0, approved: 0, draft: 0, cancelled: 0 };
  }

  async list(filter: {
    planYearId?: string;
    departmentId?: string;
    status?: string;
    search?: string;
    unplanned?: boolean;
    overdue?: boolean;
    startable?: boolean;
    sort?: string;
    order?: string;
    page: number;
    limit: number;
  }): Promise<{ items: PlanPositionRow[]; total: number }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (cond: (i: number) => string, value: unknown): void => {
      params.push(value);
      where.push(cond(params.length));
    };
    if (filter.planYearId) add((i) => `plan_year_id = $${i}`, filter.planYearId);
    if (filter.departmentId) add((i) => `department_id = $${i}`, filter.departmentId);
    if (filter.status) add((i) => `status = $${i}`, filter.status);
    if (filter.unplanned !== undefined) add((i) => `added_after_approval = $${i}`, filter.unplanned);
    if (filter.overdue) where.push(OVERDUE_EXISTS);
    if (filter.startable) where.push(STARTABLE_EXISTS);
    if (filter.search) {
      add(
        (i) => `(number ILIKE $${i} OR name_uz ILIKE $${i} OR name_ru ILIKE $${i} OR name_en ILIKE $${i})`,
        `%${filter.search}%`,
      );
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const totals = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM plan_positions ${whereSql}`,
      params,
    );
    const total = Number(totals[0]?.count ?? 0);
    params.push(filter.limit);
    const limitIdx = params.length;
    params.push((filter.page - 1) * filter.limit);
    const offsetIdx = params.length;
    const sortCol = filter.sort === 'status' ? 'status' : 'number';
    const dir = filter.order === 'asc' ? 'ASC' : 'DESC';
    const items = await this.db.query<PlanPositionRow[]>(
      `SELECT ${POS_COLUMNS},
              (SELECT d.name_uz FROM departments d WHERE d.id = plan_positions.department_id) AS department_name_uz,
              (SELECT array_agg(DISTINCT pi.quarter ORDER BY pi.quarter) FROM plan_items pi
                WHERE pi.plan_position_id = plan_positions.id) AS quarters,
              (SELECT count(*)::int FROM purchases pu JOIN plan_items pi ON pi.id = pu.plan_item_id
                WHERE pi.plan_position_id = plan_positions.id AND pu.status <> 'stopped') AS linked_purchases,
              (SELECT pu.number FROM purchases pu JOIN plan_items pi ON pi.id = pu.plan_item_id
                WHERE pi.plan_position_id = plan_positions.id AND pu.status <> 'stopped'
                ORDER BY pu.created_at LIMIT 1) AS linked_purchase_number,
              (SELECT count(*)::int FROM plan_items pi
                 JOIN plan_positions pp ON pp.id = pi.plan_position_id
                 JOIN plan_years py ON py.id = pp.plan_year_id
                WHERE pi.plan_position_id = plan_positions.id AND ${OVERDUE_SQL}) AS overdue_items,
              (SELECT count(*)::int FROM plan_item_decisions d
                 JOIN plan_items pi ON pi.id = d.plan_item_id
                WHERE pi.plan_position_id = plan_positions.id AND d.status = 'proposed') AS pending_decisions
         FROM plan_positions ${whereSql}
        ORDER BY ${sortCol} ${dir} LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params,
    );
    return { items, total };
  }

  async findById(id: string): Promise<PlanPositionRow | null> {
    const rows = await this.db.query<PlanPositionRow[]>(
      `SELECT ${POS_COLUMNS} FROM plan_positions WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** An unplanned position (`added_after_approval`) is stored already approved: the economist and
   * the General Director approved it before XT recorded it (Part B §1a, decision 2026-11-25). */
  async create(tx: Sql, input: CreatePlanPositionRow): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO plan_positions
         (number, plan_year_id, department_id, name_uz, name_ru, name_en,
          estimated_amount_minor, added_after_approval, created_by,
          status, approved_by, approved_at, quantity)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
               CASE WHEN $8 THEN 'approved' ELSE 'draft' END,
               CASE WHEN $8 THEN $9::uuid END,
               CASE WHEN $8 THEN now() END, $10) RETURNING id`,
      [
        input.number,
        input.plan_year_id,
        input.department_id,
        input.name_uz,
        input.name_ru,
        input.name_en,
        input.estimated_amount_minor,
        input.added_after_approval,
        input.created_by,
        input.quantity,
      ],
    );
    return rows[0].id;
  }

  async update(tx: Sql, id: string, fields: UpdatePlanPositionFields): Promise<void> {
    await tx.query(
      `UPDATE plan_positions
          SET name_uz = COALESCE($2, name_uz),
              name_ru = COALESCE($3, name_ru),
              name_en = COALESCE($4, name_en),
              department_id = COALESCE($5, department_id),
              estimated_amount_minor = COALESCE($6, estimated_amount_minor),
              quantity = COALESCE($7, quantity),
              updated_at = now()
        WHERE id = $1`,
      [
        id,
        fields.name_uz,
        fields.name_ru,
        fields.name_en,
        fields.department_id,
        fields.estimated_amount_minor,
        fields.quantity,
      ],
    );
  }

  async approve(tx: Sql, id: string, actorId: string): Promise<void> {
    await tx.query(
      `UPDATE plan_positions SET status = 'approved', approved_by = $2, approved_at = now(), updated_at = now()
        WHERE id = $1`,
      [id, actorId],
    );
  }

  async cancel(tx: Sql, id: string, reason: string): Promise<void> {
    await tx.query(
      `UPDATE plan_positions SET status = 'cancelled', cancel_reason = $2, updated_at = now()
        WHERE id = $1`,
      [id, reason],
    );
  }

  /** The department of the user's current position ( for the `:own_department` scope ). */
  async departmentOfUser(userId: string): Promise<string | null> {
    const rows = await this.db.query<{ department_id: string }[]>(
      `SELECT p.department_id FROM users u JOIN positions p ON p.id = u.position_id WHERE u.id = $1`,
      [userId],
    );
    return rows[0]?.department_id ?? null;
  }
}
