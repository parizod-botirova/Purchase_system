import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';

/** After the contract: delivery and acceptance (stages 7–8) and the closing report (stage 10). */
@Injectable()
export class FulfilmentRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  // --- delivery ---

  async upsertDelivery(tx: Sql, purchaseId: string, fields: Record<string, unknown>): Promise<void> {
    await tx.query(
      `INSERT INTO purchase_deliveries (purchase_id, delivery_due_date, goods_arrived_at, goods_compliant, goods_comment, goods_returned)
       VALUES ($1, $2::date, $3, $4, $5, $4 IS FALSE)
       ON CONFLICT (purchase_id) DO UPDATE SET
         delivery_due_date = COALESCE($2::date, purchase_deliveries.delivery_due_date),
         goods_arrived_at = COALESCE($3, purchase_deliveries.goods_arrived_at),
         goods_compliant = COALESCE($4, purchase_deliveries.goods_compliant),
         goods_comment = COALESCE($5, purchase_deliveries.goods_comment),
         -- once returned, always returned (the column "Tovar qaytarildi")
         goods_returned = purchase_deliveries.goods_returned OR $4 IS FALSE,
         updated_at = now()`,
      [
        purchaseId,
        fields.delivery_due_date ?? null,
        fields.goods_arrived_at ?? null,
        fields.goods_compliant ?? null,
        fields.goods_comment ?? null,
      ],
    );
  }

  deliveryOf(purchaseId: string, sql: Sql = this.db): Promise<Record<string, unknown> | null> {
    return sql
      .query<Record<string, unknown>[]>(
        `SELECT purchase_id, delivery_due_date::text, poa_file_id, goods_arrived_at, goods_compliant, goods_comment,
                goods_returned
           FROM purchase_deliveries WHERE purchase_id = $1`,
        [purchaseId],
      )
      .then((r) => r[0] ?? null);
  }

  // --- closure ---

  async upsertClosure(tx: Sql, purchaseId: string, fields: Record<string, unknown>): Promise<void> {
    await tx.query(
      `INSERT INTO purchase_closures (purchase_id, report_status, commission_minor, refund_minor)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (purchase_id) DO UPDATE SET
         report_status = COALESCE($2, purchase_closures.report_status),
         commission_minor = COALESCE($3, purchase_closures.commission_minor),
         refund_minor = COALESCE($4, purchase_closures.refund_minor)`,
      [purchaseId, fields.report_status ?? null, fields.commission_minor ?? null, fields.refund_minor ?? null],
    );
  }

  async completeClosure(tx: Sql, purchaseId: string, actorId: string): Promise<void> {
    await tx.query(
      `UPDATE purchase_closures SET completed_at = now(), completed_by = $2 WHERE purchase_id = $1`,
      [purchaseId, actorId],
    );
  }

  closureOf(purchaseId: string): Promise<Record<string, unknown> | null> {
    return this.db
      .query<Record<string, unknown>[]>(
        `SELECT purchase_id, report_status, commission_minor::text, refund_minor::text, completed_at
           FROM purchase_closures WHERE purchase_id = $1`,
        [purchaseId],
      )
      .then((r) => r[0] ?? null);
  }
}
