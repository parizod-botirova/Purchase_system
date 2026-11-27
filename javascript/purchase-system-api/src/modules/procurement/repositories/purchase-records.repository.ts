import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';

/** Insert-only records attached to a purchase: comments and documents (file references). */
@Injectable()
export class PurchaseRecordsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  // --- comments ---

  async insertComment(tx: Sql, purchaseId: string, body: string, stageNo: number | null, actorId: string): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO purchase_comments (purchase_id, stage_no, body, author_id) VALUES ($1, $2, $3, $4) RETURNING id`,
      [purchaseId, stageNo, body, actorId],
    );
    return rows[0].id;
  }

  commentsOf(purchaseId: string): Promise<Record<string, unknown>[]> {
    return this.db.query<Record<string, unknown>[]>(
      `SELECT c.id, c.stage_no, c.body, c.author_id, c.issue_id, c.created_at,
              u.number AS author_number,
              (SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                WHERE ur.user_id = c.author_id ORDER BY r.is_system DESC, r.code LIMIT 1) AS author_role_code
         FROM purchase_comments c
         LEFT JOIN users u ON u.id = c.author_id
        WHERE c.purchase_id = $1 ORDER BY c.created_at`,
      [purchaseId],
    );
  }

  // --- documents ---

  async insertDocument(tx: Sql, purchaseId: string, kind: string, fileId: string, actorId: string): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO purchase_documents (purchase_id, document_kind, file_id, uploaded_by)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [purchaseId, kind, fileId, actorId],
    );
    return rows[0].id;
  }

  /** How many of these file ids exist (a start document must be a real uploaded file). */
  async countFiles(ids: string[]): Promise<number> {
    const rows = await this.db.query<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM files WHERE id = ANY($1::uuid[])`,
      [ids],
    );
    return rows[0]?.n ?? 0;
  }

  documentsOf(purchaseId: string): Promise<Record<string, unknown>[]> {
    return this.db.query<Record<string, unknown>[]>(
      `SELECT d.id, d.document_kind, d.file_id, d.uploaded_by, d.created_at, f.file_name
         FROM purchase_documents d
         LEFT JOIN files f ON f.id = d.file_id
        WHERE d.purchase_id = $1 ORDER BY d.created_at`,
      [purchaseId],
    );
  }

  async hasDocument(purchaseId: string, kind: string): Promise<boolean> {
    const rows = await this.db.query<{ one: number }[]>(
      `SELECT 1 AS one FROM purchase_documents WHERE purchase_id = $1 AND document_kind = $2 LIMIT 1`,
      [purchaseId, kind],
    );
    return rows.length > 0;
  }
}
