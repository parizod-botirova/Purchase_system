import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { PlanItemRow } from '../entities/planning.entity.js';

export interface NewPlanItem {
  number: string;
  quarter: number;
  planned_amount_minor: number;
}

/** Today in company time (Asia/Tashkent) as a SQL date expression. */
export const TODAY_SQL = `(now() AT TIME ZONE 'Asia/Tashkent')::date`;

/**
 * "Overdue" plan item (Part B §1a, decision 2026-11-23), derived and never stored: the item
 * belongs to an approved position of a plan year that is not closed, it is open, BD has not
 * allowed a late start, its quarter has ended, and no purchase (other than a stopped one)
 * uses it. Expects the aliases `pi` (plan_items), `pp` (plan_positions), `py` (plan_years).
 */
export const OVERDUE_SQL = `(pp.status = 'approved' AND py.status <> 'closed'
  AND pi.status = 'open' AND NOT pi.late_allowed
  AND (make_date(py.year, pi.quarter * 3, 1) + interval '1 month')::date <= ${TODAY_SQL}
  AND NOT EXISTS (SELECT 1 FROM purchases op
                   WHERE op.plan_item_id = pi.id AND op.status <> 'stopped'))`;

/** Quarterly plan items of a position. */
@Injectable()
export class PlanItemsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async itemsOf(planPositionId: string): Promise<PlanItemRow[]> {
    return this.db.query<PlanItemRow[]>(
      `SELECT pi.id, pi.number, pi.plan_position_id, pi.quarter,
              pi.planned_amount_minor::text AS planned_amount_minor,
              pi.status, pi.late_allowed, ${OVERDUE_SQL} AS overdue,
              pu.number AS purchase_number, pu.status AS purchase_status,
              d.id AS pending_decision_id, d.kind AS pending_decision_kind,
              d.target_quarter AS pending_decision_target_quarter
         FROM plan_items pi
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         JOIN plan_years py ON py.id = pp.plan_year_id
         LEFT JOIN LATERAL (
           SELECT number, status FROM purchases
            WHERE plan_item_id = pi.id AND status <> 'stopped'
            ORDER BY created_at DESC LIMIT 1
         ) pu ON true
         LEFT JOIN plan_item_decisions d ON d.plan_item_id = pi.id AND d.status = 'proposed'
        WHERE pi.plan_position_id = $1 ORDER BY pi.quarter, pi.number`,
      [planPositionId],
    );
  }

  async insert(tx: Sql, planPositionId: string, items: NewPlanItem[]): Promise<void> {
    for (const item of items) {
      await tx.query(
        `INSERT INTO plan_items (number, plan_position_id, quarter, planned_amount_minor)
         VALUES ($1, $2, $3, $4)`,
        [item.number, planPositionId, item.quarter, item.planned_amount_minor],
      );
    }
  }

  async deleteForPosition(tx: Sql, planPositionId: string): Promise<void> {
    await tx.query(`DELETE FROM plan_items WHERE plan_position_id = $1`, [planPositionId]);
  }
}
