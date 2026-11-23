import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { PurchaseStageRow } from '../entities/procurement.entity.js';

/** The 10 `purchase_stages` rows of each purchase: pending → current → done. */
@Injectable()
export class StagesRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async insertStage(tx: Sql, purchaseId: string, stageNo: number, status: string, dueOn: string | null): Promise<void> {
    await tx.query(
      `INSERT INTO purchase_stages (purchase_id, stage_no, status, due_on, started_at, done_at)
       VALUES ($1, $2, $3, $4::date, CASE WHEN $3 <> 'pending' THEN now() END,
               CASE WHEN $3 = 'done' THEN now() END)`,
      [purchaseId, stageNo, status, dueOn],
    );
  }

  async startStage(tx: Sql, purchaseId: string, stageNo: number, dueOn: string | null): Promise<void> {
    await tx.query(
      `UPDATE purchase_stages SET status = 'current', started_at = now(), due_on = $3::date
        WHERE purchase_id = $1 AND stage_no = $2`,
      [purchaseId, stageNo, dueOn],
    );
  }

  async finishStage(tx: Sql, purchaseId: string, stageNo: number): Promise<void> {
    await tx.query(
      `UPDATE purchase_stages SET status = 'done', done_at = now()
        WHERE purchase_id = $1 AND stage_no = $2`,
      [purchaseId, stageNo],
    );
  }

  async resetStagesFrom(tx: Sql, purchaseId: string, fromStage: number): Promise<void> {
    await tx.query(
      `UPDATE purchase_stages SET status = 'pending', started_at = NULL, done_at = NULL, due_on = NULL
        WHERE purchase_id = $1 AND stage_no > $2`,
      [purchaseId, fromStage],
    );
  }

  stagesOf(purchaseId: string): Promise<PurchaseStageRow[]> {
    return this.db.query<PurchaseStageRow[]>(
      `SELECT stage_no, status, due_on::text, started_at, done_at
         FROM purchase_stages WHERE purchase_id = $1 ORDER BY stage_no`,
      [purchaseId],
    );
  }

  /** Active purchases whose current stage is due on or before the given date (for the daily
   * deadline reminder job, FEAT-04 §5b). */
  dueStagePurchases(
    dueOnOrBefore: string,
  ): Promise<{ id: string; current_stage_no: number; department_id: string; due_on: string }[]> {
    return this.db.query(
      `SELECT p.id, p.current_stage_no, p.department_id, s.due_on::text AS due_on
         FROM purchases p
         JOIN purchase_stages s ON s.purchase_id = p.id AND s.status = 'current'
        WHERE p.status = 'active' AND s.due_on IS NOT NULL AND s.due_on <= $1`,
      [dueOnOrBefore],
    );
  }
}
