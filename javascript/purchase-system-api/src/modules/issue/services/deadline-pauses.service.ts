import { Injectable } from '@nestjs/common';
import { WorkCalendarService } from '@modules/organization/services/work-calendar.service.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { IssueRow } from '../entities/issue.entity.js';
import { DeadlinePausesRepository } from '../repositories/deadline-pauses.repository.js';

const today = (): string => new Date().toISOString().slice(0, 10);

/** Deadline clock (Part B §4). Raising an issue opens a pause; answering resumes it and
 * pushes the current stage + overall purchase deadlines forward by the paused working days. */
@Injectable()
export class DeadlinePausesService {
  constructor(
    private readonly pauses: DeadlinePausesRepository,
    private readonly calendar: WorkCalendarService,
  ) {}

  async open(tx: Sql, purchaseId: string, issueId: string, stageNo: number): Promise<void> {
    await this.pauses.open(tx, purchaseId, issueId, stageNo);
  }

  /** Resume the issue's open pause; returns the paused working days. */
  async resume(tx: Sql, issue: IssueRow): Promise<number> {
    const pause = await this.pauses.openForIssue(tx, issue.id);
    if (!pause) return 0;
    const from = new Date(pause.paused_from).toISOString().slice(0, 10);
    const workingDays = await this.calendar.countWorkingDays(from, today());
    await this.pauses.resume(tx, pause.id, workingDays);
    // Advance the deadlines by this pause's working days. With several concurrent open
    // issues the union should be used; advancing per-pause is correct for the common
    // single-issue case (union refinement deferred).
    if (workingDays > 0) {
      const stageDue = await this.pauses.currentStageDue(tx, pause.purchase_id, pause.stage_no);
      if (stageDue)
        await this.pauses.setStageDue(
          tx,
          pause.purchase_id,
          pause.stage_no,
          await this.calendar.addWorkingDays(stageDue, workingDays),
        );
      const overall = await this.pauses.overallDue(tx, pause.purchase_id);
      if (overall)
        await this.pauses.setOverallDue(
          tx,
          pause.purchase_id,
          await this.calendar.addWorkingDays(overall, workingDays),
        );
    }
    return workingDays;
  }
}
