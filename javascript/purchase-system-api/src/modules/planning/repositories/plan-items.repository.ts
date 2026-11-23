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

/** Quarterly plan items of a position. */
@Injectable()
export class PlanItemsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async itemsOf(planPositionId: string): Promise<PlanItemRow[]> {
    return this.db.query<PlanItemRow[]>(
      `SELECT pi.id, pi.number, pi.plan_position_id, pi.quarter,
              pi.planned_amount_minor::text AS planned_amount_minor,
              pu.number AS purchase_number, pu.status AS purchase_status
         FROM plan_items pi
         LEFT JOIN LATERAL (
           SELECT number, status FROM purchases
            WHERE plan_item_id = pi.id AND status <> 'stopped'
            ORDER BY created_at DESC LIMIT 1
         ) pu ON true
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
