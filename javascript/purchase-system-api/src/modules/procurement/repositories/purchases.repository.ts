import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import type { Sql } from '@shared/types/sql.types.js';
import { OVERDUE_SQL } from '@modules/planning/repositories/plan-items.repository.js';
import type { PurchaseRow } from '../entities/procurement.entity.js';

export interface PlanItemInfo {
  plan_item_id: string;
  plan_position_id: string;
  department_id: string;
  plan_status: string;
  year_status: string;
  item_status: 'open' | 'cancelled';
  /** Quarter ended without a purchase and BD has not decided (Part B §1a). */
  overdue: boolean;
}

export interface NewPurchase {
  number: string;
  plan_item_id: string;
  department_id: string;
  method: string;
  started_by: string;
}

/** The purchase row itself (raw parameterized SQL): start, lookup, status, list and stats.
 * Version checks go through `lockForUpdate`, which locks the row and compares the optimistic
 * `version`. Stages, checkpoints, money, fulfilment and records have their own repositories. */
@Injectable()
export class PurchasesRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  // --- plan item (start) ---

  async planItemInfo(planItemId: string): Promise<PlanItemInfo | null> {
    const rows = await this.db.query<PlanItemInfo[]>(
      `SELECT pi.id AS plan_item_id, pp.id AS plan_position_id, pp.department_id,
              pp.status AS plan_status, py.status AS year_status,
              pi.status AS item_status, ${OVERDUE_SQL} AS overdue
         FROM plan_items pi
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         JOIN plan_years py ON py.id = pp.plan_year_id
        WHERE pi.id = $1`,
      [planItemId],
    );
    return rows[0] ?? null;
  }

  async departmentOfUser(userId: string): Promise<string | null> {
    const rows = await this.db.query<{ department_id: string }[]>(
      `SELECT pos.department_id FROM users u JOIN positions pos ON pos.id = u.position_id WHERE u.id = $1`,
      [userId],
    );
    return rows[0]?.department_id ?? null;
  }

  // --- purchases ---

  async create(tx: Sql, input: NewPurchase): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO purchases (number, plan_item_id, department_id, method, status,
                              current_stage_no, started_by)
       VALUES ($1, $2, $3, $4, 'active', 2, $5) RETURNING id`,
      [input.number, input.plan_item_id, input.department_id, input.method, input.started_by],
    );
    return rows[0].id;
  }

  findByNumber(number: string): Promise<PurchaseRow | null> {
    return this.findOne(`number = $1`, number);
  }

  /** Display fields for the detail header (Figma top card): name, department, Reja ID, planned price. */
  async infoOf(id: string): Promise<Record<string, unknown> | null> {
    const rows = await this.db.query<Record<string, unknown>[]>(
      `SELECT pp.name_uz AS subject_uz, pp.name_ru AS subject_ru, pp.name_en AS subject_en,
              pp.number AS plan_position_number, pp.added_after_approval,
              pi.number AS plan_item_number, pi.quarter, pi.planned_amount_minor,
              d.name_uz AS department_name_uz, d.name_ru AS department_name_ru, d.name_en AS department_name_en,
              (SELECT h.reason FROM purchase_status_history h
                WHERE h.purchase_id = p.id AND h.status = p.status
                ORDER BY h.changed_at DESC LIMIT 1) AS status_reason
         FROM purchases p
         JOIN plan_items pi ON pi.id = p.plan_item_id
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         JOIN departments d ON d.id = p.department_id
        WHERE p.id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  findById(id: string): Promise<PurchaseRow | null> {
    return this.findOne(`id = $1`, id);
  }

  private async findOne(where: string, value: string): Promise<PurchaseRow | null> {
    const rows = await this.db.query<PurchaseRow[]>(
      `SELECT id, number, plan_item_id, department_id, method, status, current_stage_no,
              trade_attempt, version, overall_due_on::text, started_by, started_at, created_at, updated_at
         FROM purchases WHERE ${where}`,
      [value],
    );
    return rows[0] ?? null;
  }

  /** Lock the purchase row and verify the optimistic version; returns the locked row. */
  async lockForUpdate(tx: Sql, id: string, expectedVersion: number): Promise<PurchaseRow> {
    const rows = await tx.query<PurchaseRow[]>(
      `SELECT id, number, plan_item_id, department_id, method, status, current_stage_no,
              trade_attempt, version, overall_due_on::text, started_by, started_at, created_at, updated_at
         FROM purchases WHERE id = $1 FOR UPDATE`,
      [id],
    );
    const purchase = rows[0];
    if (!purchase) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    if (purchase.version !== expectedVersion) throw new AppError(ErrorCode.VERSION_CONFLICT);
    return purchase;
  }

  async bumpVersion(tx: Sql, id: string): Promise<void> {
    await tx.query(`UPDATE purchases SET version = version + 1, updated_at = now() WHERE id = $1`, [id]);
  }

  async setStatus(tx: Sql, id: string, status: string, reason: string | null, actorId: string): Promise<void> {
    await tx.query(`UPDATE purchases SET status = $2, updated_at = now() WHERE id = $1`, [id, status]);
    await tx.query(
      `INSERT INTO purchase_status_history (purchase_id, status, reason, changed_by)
       VALUES ($1, $2, $3, $4)`,
      [id, status, reason, actorId],
    );
  }

  async setCurrentStage(tx: Sql, id: string, stageNo: number, tradeAttempt?: number): Promise<void> {
    if (tradeAttempt === undefined)
      await tx.query(`UPDATE purchases SET current_stage_no = $2 WHERE id = $1`, [id, stageNo]);
    else
      await tx.query(`UPDATE purchases SET current_stage_no = $2, trade_attempt = $3 WHERE id = $1`, [
        id,
        stageNo,
        tradeAttempt,
      ]);
  }

  async setOverallDue(tx: Sql, id: string, due: string | null): Promise<void> {
    await tx.query(`UPDATE purchases SET overall_due_on = $2::date WHERE id = $1`, [id, due]);
  }

  // --- list & stats ---

  private purchaseSort(sort?: string): string {
    const cols: Record<string, string> = {
      number: 'p.number',
      overall_due_on: 'p.overall_due_on',
      created_at: 'p.created_at',
      status: 'p.status',
    };
    return cols[sort ?? 'created_at'] ?? 'p.created_at';
  }

  async stats(
    departmentId?: string,
  ): Promise<{ total: number; active: number; completed: number; overdue: number }> {
    const where = departmentId ? 'WHERE department_id = $1' : '';
    const params = departmentId ? [departmentId] : [];
    const rows = await this.db.query<
      { total: number; active: number; completed: number; overdue: number }[]
    >(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'active')::int AS active,
              count(*) FILTER (WHERE status = 'completed')::int AS completed,
              count(*) FILTER (WHERE status = 'active' AND overall_due_on IS NOT NULL
                AND overall_due_on < (now() AT TIME ZONE 'Asia/Tashkent')::date)::int AS overdue
         FROM purchases ${where}`,
      params,
    );
    return rows[0] ?? { total: 0, active: 0, completed: 0, overdue: 0 };
  }

  async list(opts: {
    stage?: number;
    status?: string;
    method?: string;
    departmentId?: string;
    search?: string;
    sort?: string;
    order?: string;
    page: number;
    limit: number;
  }): Promise<{ items: Record<string, unknown>[]; total: number }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (clause: string, value: unknown): void => {
      params.push(value);
      where.push(clause.replace('$', `$${params.length}`));
    };
    if (opts.stage !== undefined) add(`p.current_stage_no = $`, opts.stage);
    if (opts.status) add(`p.status = $`, opts.status);
    if (opts.method) add(`p.method = $`, opts.method);
    if (opts.departmentId) add(`p.department_id = $`, opts.departmentId);
    if (opts.search) {
      params.push(opts.search);
      const n = `$${params.length}`;
      where.push(
        `(p.number ILIKE '%' || ${n} || '%' OR pp.name_uz ILIKE '%' || ${n} || '%' OR pi.number ILIKE '%' || ${n} || '%')`,
      );
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRows = await this.db.query<{ count: string }[]>(
      `SELECT count(*)::text AS count FROM purchases p
         JOIN plan_items pi ON pi.id = p.plan_item_id
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         ${whereSql}`,
      params,
    );
    const items = await this.db.query<Record<string, unknown>[]>(
      `SELECT p.id, p.number, p.plan_item_id, p.department_id, p.method, p.status,
              p.current_stage_no, p.trade_attempt, p.version, p.overall_due_on::text, p.started_at,
              pp.name_uz AS subject_uz, pp.name_ru AS subject_ru, pp.name_en AS subject_en,
              d.name_uz AS department_name_uz, d.name_ru AS department_name_ru, d.name_en AS department_name_en,
              (p.overall_due_on IS NOT NULL AND p.overall_due_on < (now() AT TIME ZONE 'Asia/Tashkent')::date
               AND p.status = 'active') AS overdue,
              pi.number AS plan_item_number, pi.quarter, pi.planned_amount_minor::text, pp.added_after_approval,
              a.reference_price_minor::text, a.budget_code, a.max_price_minor::text, a.approved_at,
              c.contract_price_minor::text, c.resolution_date::text,
              dl.delivery_due_date::text, dl.goods_compliant, COALESCE(dl.goods_returned, false) AS goods_returned,
              (SELECT sum(x.amount_minor)::text FROM exchange_transactions x
                WHERE x.purchase_id = p.id AND x.kind = 'deposit' AND x.trade_attempt = p.trade_attempt) AS deposit_minor,
              (SELECT sum(x.amount_minor)::text FROM exchange_transactions x
                WHERE x.purchase_id = p.id AND x.kind = 'commission' AND x.trade_attempt = p.trade_attempt) AS commission_minor,
              (SELECT sum(x.amount_minor)::text FROM exchange_transactions x
                WHERE x.purchase_id = p.id AND x.kind = 'refund' AND x.trade_attempt = p.trade_attempt) AS refund_minor,
              COALESCE((SELECT array_agg(pc.checkpoint_code) FROM purchase_checkpoints pc
                WHERE pc.purchase_id = p.id AND pc.trade_attempt = p.trade_attempt AND pc.revoked_at IS NULL),
                '{}') AS checkpoint_codes,
              (SELECT count(*)::int FROM issues i
                WHERE i.purchase_id = p.id AND i.status IN ('new', 'in_progress', 'answered')) AS open_issues
         FROM purchases p
         JOIN plan_items pi ON pi.id = p.plan_item_id
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         JOIN departments d ON d.id = p.department_id
         LEFT JOIN purchase_allocations a ON a.purchase_id = p.id
         LEFT JOIN purchase_contracts c ON c.purchase_id = p.id
         LEFT JOIN purchase_deliveries dl ON dl.purchase_id = p.id
         ${whereSql}
        ORDER BY ${this.purchaseSort(opts.sort)} ${opts.order === 'asc' ? 'ASC' : 'DESC'} NULLS LAST
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, opts.limit, (opts.page - 1) * opts.limit],
    );
    return { items, total: Number(totalRows[0].count) };
  }
}
