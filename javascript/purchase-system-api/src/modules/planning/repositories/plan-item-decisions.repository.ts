import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { PlanDecisionKind, PlanItemDecisionRow } from '../entities/planning.entity.js';
import { OVERDUE_SQL, TODAY_SQL } from './plan-items.repository.js';

/** The item facts a proposal or decision is checked against. */
export interface DecisionItemInfo {
  plan_item_id: string;
  item_number: string;
  quarter: number;
  planned_amount_minor: string;
  item_status: 'open' | 'cancelled';
  plan_position_id: string;
  position_number: string;
  position_name_uz: string;
  position_status: string;
  year: number;
  overdue: boolean;
  /** Quarters already used by the position's other items (a move may not land on them). */
  taken_quarters: number[];
  /** The current quarter in company time when the plan year is this year; 5 = year is over. */
  current_quarter: number;
}

export interface DecisionListRow extends PlanItemDecisionRow {
  item_number: string;
  plan_position_id: string;
  position_number: string;
  position_name_uz: string;
  department_name_uz: string | null;
  proposed_by_number: string | null;
  decided_by_number: string | null;
}

const LIST_COLUMNS = `d.id, d.plan_item_id, d.kind, d.from_quarter, d.target_quarter,
  d.amount_minor::text AS amount_minor, d.status, d.proposal_comment, d.proposed_by,
  d.proposed_at, d.decision_comment, d.decided_by, d.decided_at,
  pi.number AS item_number, pp.id AS plan_position_id, pp.number AS position_number,
  pp.name_uz AS position_name_uz, dep.name_uz AS department_name_uz,
  up.number AS proposed_by_number, ud.number AS decided_by_number`;

const LIST_FROM = `FROM plan_item_decisions d
  JOIN plan_items pi ON pi.id = d.plan_item_id
  JOIN plan_positions pp ON pp.id = pi.plan_position_id
  LEFT JOIN departments dep ON dep.id = pp.department_id
  LEFT JOIN users up ON up.id = d.proposed_by
  LEFT JOIN users ud ON ud.id = d.decided_by`;

/** Decisions on overdue plan items: XT proposes, BD approves or rejects (Part B §1a). */
@Injectable()
export class PlanItemDecisionsRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  /** Item facts for checking a proposal; `tx` locks the item row while deciding. */
  async itemInfo(planItemId: string, tx?: Sql): Promise<DecisionItemInfo | null> {
    const runner = tx ?? this.db;
    const rows = await runner.query<DecisionItemInfo[]>(
      `SELECT pi.id AS plan_item_id, pi.number AS item_number, pi.quarter,
              pi.planned_amount_minor::text AS planned_amount_minor, pi.status AS item_status,
              pp.id AS plan_position_id, pp.number AS position_number,
              pp.name_uz AS position_name_uz, pp.status AS position_status, py.year,
              ${OVERDUE_SQL} AS overdue,
              COALESCE((SELECT array_agg(o.quarter ORDER BY o.quarter) FROM plan_items o
                         WHERE o.plan_position_id = pp.id AND o.id <> pi.id
                           AND o.status = 'open'), '{}') AS taken_quarters,
              CASE WHEN py.year < EXTRACT(YEAR FROM ${TODAY_SQL})::int THEN 5
                   WHEN py.year > EXTRACT(YEAR FROM ${TODAY_SQL})::int THEN 1
                   ELSE EXTRACT(QUARTER FROM ${TODAY_SQL})::int END AS current_quarter
         FROM plan_items pi
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         JOIN plan_years py ON py.id = pp.plan_year_id
        WHERE pi.id = $1${tx ? ' FOR UPDATE OF pi' : ''}`,
      [planItemId],
    );
    return rows[0] ?? null;
  }

  async hasOpenProposal(planItemId: string, tx?: Sql): Promise<boolean> {
    const rows = await (tx ?? this.db).query<{ one: number }[]>(
      `SELECT 1 AS one FROM plan_item_decisions WHERE plan_item_id = $1 AND status = 'proposed'`,
      [planItemId],
    );
    return rows.length > 0;
  }

  async insertProposal(
    tx: Sql,
    input: {
      plan_item_id: string;
      kind: PlanDecisionKind;
      from_quarter: number;
      target_quarter: number | null;
      amount_minor: string;
      comment: string;
      proposed_by: string;
    },
  ): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO plan_item_decisions
         (plan_item_id, kind, from_quarter, target_quarter, amount_minor, proposal_comment, proposed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        input.plan_item_id,
        input.kind,
        input.from_quarter,
        input.target_quarter,
        input.amount_minor,
        input.comment,
        input.proposed_by,
      ],
    );
    return rows[0].id;
  }

  /** The decision row locked for update (inside the deciding transaction). */
  async lock(tx: Sql, id: string): Promise<PlanItemDecisionRow | null> {
    const rows = await tx.query<PlanItemDecisionRow[]>(
      `SELECT id, plan_item_id, kind, from_quarter, target_quarter,
              amount_minor::text AS amount_minor, status, proposal_comment, proposed_by,
              proposed_at, decision_comment, decided_by, decided_at
         FROM plan_item_decisions WHERE id = $1 FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  }

  async decide(
    tx: Sql,
    id: string,
    status: 'approved' | 'rejected',
    comment: string | null,
    actorId: string,
  ): Promise<void> {
    await tx.query(
      `UPDATE plan_item_decisions
          SET status = $2, decision_comment = $3, decided_by = $4, decided_at = now()
        WHERE id = $1`,
      [id, status, comment, actorId],
    );
  }

  /** Apply an approved decision to the item (and, for a cancel, to the position). */
  async applyContinue(tx: Sql, planItemId: string): Promise<void> {
    await tx.query(`UPDATE plan_items SET late_allowed = true WHERE id = $1`, [planItemId]);
  }

  async applyMove(tx: Sql, planItemId: string, quarter: number): Promise<void> {
    await tx.query(`UPDATE plan_items SET quarter = $2 WHERE id = $1`, [planItemId, quarter]);
  }

  /** Cancel the item and take its amount out of the position; a position left with no open
   * item is cancelled too. Returns true when the whole position was cancelled. */
  async applyCancel(tx: Sql, planItemId: string, reason: string): Promise<boolean> {
    // Plain UPDATEs + SELECTs: TypeORM returns `[rows, count]` for UPDATE … RETURNING.
    await tx.query(`UPDATE plan_items SET status = 'cancelled' WHERE id = $1`, [planItemId]);
    const [{ plan_position_id: positionId }] = await tx.query<{ plan_position_id: string }[]>(
      `SELECT plan_position_id FROM plan_items WHERE id = $1`,
      [planItemId],
    );
    await tx.query(
      `UPDATE plan_positions
          SET estimated_amount_minor = (SELECT COALESCE(sum(planned_amount_minor), 0)
                                          FROM plan_items WHERE plan_position_id = $1
                                           AND status = 'open'),
              updated_at = now()
        WHERE id = $1`,
      [positionId],
    );
    const [{ open }] = await tx.query<{ open: number }[]>(
      `SELECT count(*)::int AS open FROM plan_items WHERE plan_position_id = $1 AND status = 'open'`,
      [positionId],
    );
    if (open > 0) return false;
    await tx.query(
      `UPDATE plan_positions SET status = 'cancelled', cancel_reason = $2, updated_at = now()
        WHERE id = $1`,
      [positionId, reason],
    );
    return true;
  }

  /** Decisions, newest first: a position's history, or BD's inbox (`status = proposed`). */
  async list(filter: { positionId?: string; status?: string }): Promise<DecisionListRow[]> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.positionId) {
      params.push(filter.positionId);
      where.push(`pp.id = $${params.length}`);
    }
    if (filter.status) {
      params.push(filter.status);
      where.push(`d.status = $${params.length}`);
    }
    return this.db.query<DecisionListRow[]>(
      `SELECT ${LIST_COLUMNS} ${LIST_FROM}
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY d.proposed_at DESC LIMIT 200`,
      params,
    );
  }

  async findListRow(id: string): Promise<DecisionListRow | null> {
    const rows = await this.db.query<DecisionListRow[]>(
      `SELECT ${LIST_COLUMNS} ${LIST_FROM} WHERE d.id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** Overdue items of one ended quarter (for the quarter-start reminder). */
  async countOverdue(year: number, quarter: number): Promise<number> {
    const rows = await this.db.query<{ count: number }[]>(
      `SELECT count(*)::int AS count
         FROM plan_items pi
         JOIN plan_positions pp ON pp.id = pi.plan_position_id
         JOIN plan_years py ON py.id = pp.plan_year_id
        WHERE py.year = $1 AND pi.quarter = $2 AND ${OVERDUE_SQL}`,
      [year, quarter],
    );
    return rows[0]?.count ?? 0;
  }
}
