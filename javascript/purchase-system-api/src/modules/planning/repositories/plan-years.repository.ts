import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { PlanYearRow, PlanYearWithTotals } from '../entities/planning.entity.js';

const YEAR_COLUMNS = `id, year, status, approved_by, approved_at, closed_at, created_at, updated_at`;

/** Plan years and their approved-position totals. */
@Injectable()
export class PlanYearsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async list(): Promise<PlanYearWithTotals[]> {
    return this.db.query<PlanYearWithTotals[]>(
      `SELECT ${YEAR_COLUMNS},
              (SELECT count(*)::int FROM plan_positions pp
                WHERE pp.plan_year_id = y.id AND pp.status <> 'cancelled') AS position_count,
              COALESCE((SELECT sum(estimated_amount_minor) FROM plan_positions pp
                WHERE pp.plan_year_id = y.id AND pp.status = 'approved'), 0)::text AS approved_amount_minor
         FROM plan_years y
        ORDER BY y.year DESC`,
    );
  }

  async findById(id: string): Promise<PlanYearRow | null> {
    const rows = await this.db.query<PlanYearRow[]>(
      `SELECT ${YEAR_COLUMNS} FROM plan_years WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async yearExists(year: number): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM plan_years WHERE year = $1 LIMIT 1`,
      [year],
    );
    return rows.length > 0;
  }

  async create(tx: Sql, year: number): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO plan_years (year) VALUES ($1) RETURNING id`,
      [year],
    );
    return rows[0].id;
  }

  /** Approve the year: flip it and every draft position to `approved`. */
  async approve(tx: Sql, id: string, actorId: string): Promise<void> {
    await tx.query(
      `UPDATE plan_positions SET status = 'approved', approved_by = $2, approved_at = now(), updated_at = now()
        WHERE plan_year_id = $1 AND status = 'draft'`,
      [id, actorId],
    );
    await tx.query(
      `UPDATE plan_years SET status = 'approved', approved_by = $2, approved_at = now(), updated_at = now()
        WHERE id = $1`,
      [id, actorId],
    );
  }

  async close(tx: Sql, id: string): Promise<void> {
    await tx.query(
      `UPDATE plan_years SET status = 'closed', closed_at = now(), updated_at = now() WHERE id = $1`,
      [id],
    );
  }
}
