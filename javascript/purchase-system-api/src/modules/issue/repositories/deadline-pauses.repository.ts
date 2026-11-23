import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { DeadlinePauseRow } from '../entities/issue.entity.js';

@Injectable()
export class DeadlinePausesRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async open(tx: Sql, purchaseId: string, issueId: string, stageNo: number): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO deadline_pauses (purchase_id, issue_id, stage_no)
       VALUES ($1, $2, $3) RETURNING id`,
      [purchaseId, issueId, stageNo],
    );
    return rows[0].id;
  }

  /** The still-open pause for an issue (there is at most one). */
  async openForIssue(tx: Sql, issueId: string): Promise<DeadlinePauseRow | null> {
    const rows = await tx.query<DeadlinePauseRow[]>(
      `SELECT id, purchase_id, issue_id, stage_no, paused_from, resumed_at, working_days
       FROM deadline_pauses WHERE issue_id = $1 AND resumed_at IS NULL ORDER BY paused_from DESC LIMIT 1`,
      [issueId],
    );
    return rows[0] ?? null;
  }

  /** True while any pause on the purchase is still open (used to avoid double-advancing). */
  async otherOpenPauses(tx: Sql, purchaseId: string, exceptPauseId: string): Promise<number> {
    const rows = await tx.query<{ count: string }[]>(
      `SELECT count(*) AS count FROM deadline_pauses
       WHERE purchase_id = $1 AND resumed_at IS NULL AND id <> $2`,
      [purchaseId, exceptPauseId],
    );
    return Number(rows[0].count);
  }

  async resume(tx: Sql, pauseId: string, workingDays: number): Promise<void> {
    await tx.query(
      `UPDATE deadline_pauses SET resumed_at = now(), working_days = $2 WHERE id = $1`,
      [pauseId, workingDays],
    );
  }

  async pausedFromDate(pause: DeadlinePauseRow): Promise<string> {
    return new Date(pause.paused_from).toISOString().slice(0, 10);
  }

  async currentStageDue(tx: Sql, purchaseId: string, stageNo: number): Promise<string | null> {
    const rows = await tx.query<{ due_on: string | null }[]>(
      `SELECT due_on FROM purchase_stages WHERE purchase_id = $1 AND stage_no = $2`,
      [purchaseId, stageNo],
    );
    return rows[0]?.due_on ?? null;
  }

  async overallDue(tx: Sql, purchaseId: string): Promise<string | null> {
    const rows = await tx.query<{ overall_due_on: string | null }[]>(
      `SELECT overall_due_on FROM purchases WHERE id = $1`,
      [purchaseId],
    );
    return rows[0]?.overall_due_on ?? null;
  }

  async setStageDue(tx: Sql, purchaseId: string, stageNo: number, due: string): Promise<void> {
    await tx.query(
      `UPDATE purchase_stages SET due_on = $3 WHERE purchase_id = $1 AND stage_no = $2`,
      [purchaseId, stageNo, due],
    );
  }

  async setOverallDue(tx: Sql, purchaseId: string, due: string): Promise<void> {
    await tx.query(`UPDATE purchases SET overall_due_on = $2, updated_at = now() WHERE id = $1`, [
      purchaseId,
      due,
    ]);
  }
}
