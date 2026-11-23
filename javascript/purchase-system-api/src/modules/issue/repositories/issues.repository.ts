import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type {
  IssueAttachmentRow,
  IssueMessageRow,
  IssueRow,
  IssueType,
} from '../entities/issue.entity.js';

export interface NewIssue {
  number: string;
  purchase_id: string;
  stage_no: number;
  trade_attempt: number;
  type: IssueType;
  raised_by: string;
  response_due_on: string;
}

export interface ListIssuesFilter {
  status?: string;
  type?: string;
  purchaseId?: string;
  raisedBy?: string; // set for :own scope
  sort?: string;
  order?: string;
  page: number;
  limit: number;
}

const COLS = `id, number, purchase_id, stage_no, trade_attempt, type, status, raised_by,
  raised_at, response_due_on, picked_by, picked_at, answered_at, closed_at, resolved, created_at`;

@Injectable()
export class IssuesRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async create(tx: Sql, i: NewIssue): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO issues (number, purchase_id, stage_no, trade_attempt, type, raised_by, response_due_on)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [i.number, i.purchase_id, i.stage_no, i.trade_attempt, i.type, i.raised_by, i.response_due_on],
    );
    return rows[0].id;
  }

  async findById(id: string): Promise<IssueRow | null> {
    const rows = await this.db.query<IssueRow[]>(`SELECT ${COLS} FROM issues WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  /** Lock the row for a state transition. */
  async findForUpdate(tx: Sql, id: string): Promise<IssueRow | null> {
    const rows = await tx.query<IssueRow[]>(
      `SELECT ${COLS} FROM issues WHERE id = $1 FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  }

  async purchaseStatus(purchaseId: string): Promise<{ status: string; current_stage_no: number; trade_attempt: number } | null> {
    const rows = await this.db.query<{ status: string; current_stage_no: number; trade_attempt: number }[]>(
      `SELECT status, current_stage_no, trade_attempt FROM purchases WHERE id = $1`,
      [purchaseId],
    );
    return rows[0] ?? null;
  }

  async stats(
    raisedBy?: string,
  ): Promise<{ total: number; open: number; overdue: number; closed: number }> {
    const where = raisedBy ? 'WHERE raised_by = $1' : '';
    const params = raisedBy ? [raisedBy] : [];
    const rows = await this.db.query<
      { total: number; open: number; overdue: number; closed: number }[]
    >(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status IN ('new', 'in_progress'))::int AS open,
              count(*) FILTER (WHERE status IN ('new', 'in_progress')
                AND response_due_on < (now() AT TIME ZONE 'Asia/Tashkent')::date)::int AS overdue,
              count(*) FILTER (WHERE status = 'closed')::int AS closed
         FROM issues ${where}`,
      params,
    );
    return rows[0] ?? { total: 0, open: 0, overdue: 0, closed: 0 };
  }

  async list(f: ListIssuesFilter): Promise<{ items: IssueRow[]; total: number }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (sql: string, v: unknown): void => {
      params.push(v);
      where.push(sql.replace('$n', `$${params.length}`));
    };
    if (f.status) add('i.status = $n', f.status);
    if (f.type) add('i.type = $n', f.type);
    if (f.purchaseId) add('i.purchase_id = $n', f.purchaseId);
    if (f.raisedBy) add('i.raised_by = $n', f.raisedBy);
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sortCols: Record<string, string> = {
      number: 'i.number',
      created_at: 'i.created_at',
      response_due_on: 'i.response_due_on',
      status: 'i.status',
    };
    const sortCol = sortCols[f.sort ?? 'created_at'] ?? 'i.created_at';
    const dir = f.order === 'asc' ? 'ASC' : 'DESC';
    const totalRows = await this.db.query<{ count: string }[]>(
      `SELECT count(*) AS count FROM issues i ${clause}`,
      params,
    );
    const total = Number(totalRows[0].count);
    const listCols = COLS.split(',')
      .map((c) => `i.${c.trim()}`)
      .join(', ');
    const items = await this.db.query<IssueRow[]>(
      `SELECT ${listCols}, p.number AS purchase_number
         FROM issues i LEFT JOIN purchases p ON p.id = i.purchase_id
         ${clause} ORDER BY ${sortCol} ${dir} NULLS LAST, i.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, f.limit, (f.page - 1) * f.limit],
    );
    return { items, total };
  }

  async listForPurchase(purchaseId: string, raisedBy?: string): Promise<IssueRow[]> {
    return this.db.query<IssueRow[]>(
      `SELECT ${COLS} FROM issues WHERE purchase_id = $1 AND ($2::uuid IS NULL OR raised_by = $2)
       ORDER BY created_at DESC`,
      [purchaseId, raisedBy ?? null],
    );
  }

  async pick(tx: Sql, id: string, actorId: string): Promise<void> {
    await tx.query(
      `UPDATE issues SET status = 'in_progress', picked_by = $2, picked_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, actorId],
    );
  }

  async markAnswered(tx: Sql, id: string): Promise<void> {
    await tx.query(
      `UPDATE issues SET status = 'answered', answered_at = now(), updated_at = now() WHERE id = $1`,
      [id],
    );
  }

  async markClosed(tx: Sql, id: string): Promise<void> {
    await tx.query(
      `UPDATE issues SET status = 'closed', closed_at = now(), resolved = true, updated_at = now() WHERE id = $1`,
      [id],
    );
  }

  async reopen(tx: Sql, id: string): Promise<void> {
    await tx.query(
      `UPDATE issues SET status = 'in_progress', resolved = false, answered_at = NULL, updated_at = now()
       WHERE id = $1`,
      [id],
    );
  }

  async messagesOf(issueId: string): Promise<IssueMessageRow[]> {
    return this.db.query<IssueMessageRow[]>(
      `SELECT id, issue_id, kind, body, resolved, author_id, created_at
       FROM issue_messages WHERE issue_id = $1 ORDER BY created_at`,
      [issueId],
    );
  }

  async attachmentsOf(issueId: string): Promise<IssueAttachmentRow[]> {
    return this.db.query<IssueAttachmentRow[]>(
      `SELECT id, issue_id, message_id, file_id, created_at
       FROM issue_attachments WHERE issue_id = $1 ORDER BY created_at`,
      [issueId],
    );
  }
}
