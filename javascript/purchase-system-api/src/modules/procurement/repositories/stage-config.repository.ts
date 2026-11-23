import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import type { CheckpointDefinitionRow, StageDefinitionRow } from '../entities/procurement.entity.js';

/** Stage configuration seed data: stage and checkpoint definitions, required documents and
 * the per-stage working-day norms (the only writable part, edited by the org_admin). */
@Injectable()
export class StageConfigRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  stageDefinitions(): Promise<StageDefinitionRow[]> {
    return this.db.query<StageDefinitionRow[]>(
      `SELECT stage_no, code, name_uz, name_ru, name_en, day_kind FROM stage_definitions ORDER BY stage_no`,
    );
  }

  checkpointDefinitions(): Promise<CheckpointDefinitionRow[]> {
    return this.db.query<CheckpointDefinitionRow[]>(
      `SELECT code, stage_no, name_uz, name_ru, name_en, sort_order
         FROM checkpoint_definitions ORDER BY stage_no, sort_order`,
    );
  }

  requiredDocuments(): Promise<Array<{ stage_no: number; document_kind: string }>> {
    return this.db.query(`SELECT stage_no, document_kind FROM stage_required_documents ORDER BY stage_no`);
  }

  stageDeadlines(): Promise<Array<{ stage_no: number; norm_days: number }>> {
    return this.db.query(`SELECT stage_no, norm_days FROM stage_deadlines ORDER BY stage_no`);
  }

  async normDays(stageNo: number): Promise<number> {
    const rows = await this.db.query<{ norm_days: number }[]>(
      `SELECT norm_days FROM stage_deadlines WHERE stage_no = $1`,
      [stageNo],
    );
    return rows[0]?.norm_days ?? 0;
  }

  async dayKind(stageNo: number): Promise<string> {
    const rows = await this.db.query<{ day_kind: string }[]>(
      `SELECT day_kind FROM stage_definitions WHERE stage_no = $1`,
      [stageNo],
    );
    if (!rows[0]) throw new AppError(ErrorCode.STAGE_DEFINITION_NOT_FOUND);
    return rows[0].day_kind;
  }

  async updateStageDeadline(stageNo: number, normDays: number, actorId: string): Promise<void> {
    const rows = await this.db.query<{ one: number }[]>(
      `UPDATE stage_deadlines SET norm_days = $2, updated_by = $3, updated_at = now()
        WHERE stage_no = $1 RETURNING 1 AS one`,
      [stageNo, normDays, actorId],
    );
    if (rows.length === 0) throw new AppError(ErrorCode.STAGE_DEFINITION_NOT_FOUND);
  }

  async checkpointStage(code: string): Promise<number | null> {
    const rows = await this.db.query<{ stage_no: number }[]>(
      `SELECT stage_no FROM checkpoint_definitions WHERE code = $1`,
      [code],
    );
    return rows[0]?.stage_no ?? null;
  }
}
