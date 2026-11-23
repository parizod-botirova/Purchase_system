import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { CheckpointRow } from '../entities/procurement.entity.js';

/** Ticked checkpoints per trade attempt. Unticking keeps the row (`revoked_at`), never deletes. */
@Injectable()
export class CheckpointsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async mark(tx: Sql, purchaseId: string, code: string, tradeAttempt: number, actorId: string): Promise<void> {
    await tx.query(
      `INSERT INTO purchase_checkpoints (purchase_id, checkpoint_code, trade_attempt, marked_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (purchase_id, checkpoint_code, trade_attempt) WHERE revoked_at IS NULL DO NOTHING`,
      [purchaseId, code, tradeAttempt, actorId],
    );
  }

  async revoke(tx: Sql, purchaseId: string, code: string, tradeAttempt: number, reason: string, actorId: string): Promise<boolean> {
    const rows = await tx.query<{ one: number }[]>(
      `UPDATE purchase_checkpoints SET revoked_at = now(), revoked_by = $5, revoke_reason = $4
        WHERE purchase_id = $1 AND checkpoint_code = $2 AND trade_attempt = $3 AND revoked_at IS NULL
        RETURNING 1 AS one`,
      [purchaseId, code, tradeAttempt, reason, actorId],
    );
    return rows.length > 0;
  }

  async activeCheckpointCodes(purchaseId: string, tradeAttempt: number, sql: Sql = this.db): Promise<string[]> {
    const rows = await sql.query<{ checkpoint_code: string }[]>(
      `SELECT checkpoint_code FROM purchase_checkpoints
        WHERE purchase_id = $1 AND trade_attempt = $2 AND revoked_at IS NULL`,
      [purchaseId, tradeAttempt],
    );
    return rows.map((r) => r.checkpoint_code);
  }

  checkpointsOf(purchaseId: string): Promise<CheckpointRow[]> {
    return this.db.query<CheckpointRow[]>(
      `SELECT checkpoint_code, trade_attempt, marked_by, marked_at
         FROM purchase_checkpoints WHERE purchase_id = $1 AND revoked_at IS NULL
        ORDER BY marked_at`,
      [purchaseId],
    );
  }
}
