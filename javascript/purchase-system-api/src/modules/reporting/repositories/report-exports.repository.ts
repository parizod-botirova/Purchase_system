import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { ReportExportRow } from '../entities/reporting.entity.js';

/** The export log: one row per generated Excel, pointing at the stored file. */
@Injectable()
export class ReportExportsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async insert(input: {
    report_code: string;
    filters: Record<string, unknown>;
    file_id: string;
    requested_by: string | null;
  }): Promise<string> {
    const rows = await this.db.query<{ id: string }[]>(
      `INSERT INTO report_exports (report_code, filters, file_id, requested_by)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [input.report_code, JSON.stringify(input.filters), input.file_id, input.requested_by],
    );
    return rows[0].id;
  }

  async listForUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: ReportExportRow[]; total: number }> {
    const offset = (page - 1) * limit;
    const items = await this.db.query<ReportExportRow[]>(
      `SELECT id, report_code, filters, file_id, created_at
         FROM report_exports WHERE requested_by = $1
        ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );
    const countRows = await this.db.query<{ count: string }[]>(
      `SELECT count(*)::text AS count FROM report_exports WHERE requested_by = $1`,
      [userId],
    );
    return { items, total: Number(countRows[0]?.count ?? 0) };
  }
}
