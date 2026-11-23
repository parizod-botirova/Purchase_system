import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { ExchangeKind } from '../entities/procurement.entity.js';

/** The money of a purchase (all tiyin): stage-2 allocation, the contract price and terms, and
 * the exchange movements (deposit, payment, commission, refund) with their balance. */
@Injectable()
export class PurchaseMoneyRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  // --- allocation ---

  async upsertAllocation(tx: Sql, purchaseId: string, fields: Record<string, unknown>): Promise<void> {
    await tx.query(
      `INSERT INTO purchase_allocations (purchase_id, reference_price_minor, budget_code, max_price_minor, financing, over_budget_comment)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (purchase_id) DO UPDATE SET
         reference_price_minor = COALESCE($2, purchase_allocations.reference_price_minor),
         budget_code = COALESCE($3, purchase_allocations.budget_code),
         max_price_minor = COALESCE($4, purchase_allocations.max_price_minor),
         financing = COALESCE($5, purchase_allocations.financing),
         over_budget_comment = COALESCE($6, purchase_allocations.over_budget_comment),
         updated_at = now()`,
      [
        purchaseId,
        fields.reference_price_minor ?? null,
        fields.budget_code ?? null,
        fields.max_price_minor ?? null,
        fields.financing ?? null,
        fields.over_budget_comment ?? null,
      ],
    );
  }

  async approveAllocation(tx: Sql, purchaseId: string, actorId: string): Promise<void> {
    await tx.query(
      `UPDATE purchase_allocations SET approved_at = now(), approved_by = $2, updated_at = now()
        WHERE purchase_id = $1`,
      [purchaseId, actorId],
    );
  }

  async clearReferences(tx: Sql, purchaseId: string): Promise<void> {
    await tx.query(
      `UPDATE purchase_allocations SET reference_price_minor = NULL, updated_at = now() WHERE purchase_id = $1`,
      [purchaseId],
    );
  }

  allocationOf(purchaseId: string, sql: Sql = this.db): Promise<Record<string, unknown> | null> {
    return sql
      .query<Record<string, unknown>[]>(
        `SELECT purchase_id, reference_price_minor::text, budget_code, max_price_minor::text,
                financing, over_budget_comment, approved_at
           FROM purchase_allocations WHERE purchase_id = $1`,
        [purchaseId],
      )
      .then((r) => r[0] ?? null);
  }

  async maxPrice(purchaseId: string): Promise<number | null> {
    const rows = await this.db.query<{ max_price_minor: string | null }[]>(
      `SELECT max_price_minor::text FROM purchase_allocations WHERE purchase_id = $1`,
      [purchaseId],
    );
    const v = rows[0]?.max_price_minor;
    return v == null ? null : Number(v);
  }

  // --- contract ---

  async upsertContract(tx: Sql, purchaseId: string, fields: Record<string, unknown>): Promise<void> {
    await tx.query(
      `INSERT INTO purchase_contracts (purchase_id, contract_price_minor, resolution_date, payment_term_days, contract_file_id)
       VALUES ($1, $2, $3::date, $4, $5)
       ON CONFLICT (purchase_id) DO UPDATE SET
         contract_price_minor = COALESCE($2, purchase_contracts.contract_price_minor),
         resolution_date = COALESCE($3::date, purchase_contracts.resolution_date),
         payment_term_days = COALESCE($4, purchase_contracts.payment_term_days),
         contract_file_id = COALESCE($5, purchase_contracts.contract_file_id),
         updated_at = now()`,
      [
        purchaseId,
        fields.contract_price_minor ?? null,
        fields.resolution_date ?? null,
        fields.payment_term_days ?? null,
        fields.contract_file_id ?? null,
      ],
    );
  }

  contractOf(purchaseId: string): Promise<Record<string, unknown> | null> {
    return this.db
      .query<Record<string, unknown>[]>(
        `SELECT purchase_id, contract_price_minor::text, resolution_date::text, payment_term_days, contract_file_id
           FROM purchase_contracts WHERE purchase_id = $1`,
        [purchaseId],
      )
      .then((r) => r[0] ?? null);
  }

  // --- exchange ---

  async insertExchange(tx: Sql, purchaseId: string, kind: ExchangeKind, amount: number, tradeAttempt: number, actorId: string): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO exchange_transactions (purchase_id, kind, amount_minor, trade_attempt, recorded_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [purchaseId, kind, amount, tradeAttempt, actorId],
    );
    return rows[0].id;
  }

  exchangeOf(purchaseId: string): Promise<Record<string, unknown>[]> {
    return this.db.query<Record<string, unknown>[]>(
      `SELECT id, kind, amount_minor::text, trade_attempt, created_at
         FROM exchange_transactions WHERE purchase_id = $1 ORDER BY created_at`,
      [purchaseId],
    );
  }

  /** deposits + payments − contract − commissions − refunds (tiyin). */
  async exchangeBalance(purchaseId: string): Promise<number> {
    const rows = await this.db.query<{ balance: string }[]>(
      `SELECT (
          COALESCE(SUM(amount_minor) FILTER (WHERE kind IN ('deposit','payment')), 0)
          - COALESCE(SUM(amount_minor) FILTER (WHERE kind IN ('commission','refund')), 0)
          - COALESCE((SELECT contract_price_minor FROM purchase_contracts WHERE purchase_id = $1), 0)
        )::text AS balance
        FROM exchange_transactions WHERE purchase_id = $1`,
      [purchaseId],
    );
    return Number(rows[0].balance);
  }
}
