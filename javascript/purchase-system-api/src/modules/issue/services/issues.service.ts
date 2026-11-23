import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { SequencesService } from '@modules/core/services/sequences.service.js';
import { SettingsService } from '@modules/core/services/settings.service.js';
import { WorkCalendarService } from '@modules/organization/services/work-calendar.service.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import { NotificationsService } from '@modules/notification/services/notifications.service.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import type { IssueRow } from '../entities/issue.entity.js';
import { IssueMessagesRepository } from '../repositories/issue-messages.repository.js';
import { IssuesRepository } from '../repositories/issues.repository.js';
import type {
  AnswerIssueInput,
  CloseIssueInput,
  IssueMessageInput,
  ListIssuesQuery,
  RaiseIssueInput,
} from '../validators/issues.validator.js';
import { DeadlinePausesService } from './deadline-pauses.service.js';

const AGGREGATE = 'issue';
const today = (): string => new Date().toISOString().slice(0, 10);

@Injectable()
export class IssuesService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly issues: IssuesRepository,
    private readonly messages: IssueMessagesRepository,
    private readonly deadlinePauses: DeadlinePausesService,
    private readonly sequences: SequencesService,
    private readonly settings: SettingsService,
    private readonly calendar: WorkCalendarService,
    private readonly outbox: OutboxRepository,
    private readonly notifications: NotificationsService,
  ) {}

  /** `issues:read` sees every issue; `issues:read:own` only the user's own. */
  private scopeRaisedBy(actor: AuthUser): string | undefined {
    if (actor.permissions.includes('issues:read')) return undefined;
    if (actor.permissions.includes('issues:read:own')) return actor.id;
    throw new AppError(ErrorCode.PERMISSION_DENIED);
  }

  async list(query: ListIssuesQuery, actor: AuthUser): Promise<{
    items: IssueRow[];
    page: number;
    limit: number;
    total: number;
  }> {
    const scope = this.scopeRaisedBy(actor);
    const { items, total } = await this.issues.list({
      status: query.status,
      type: query.type,
      purchaseId: query.purchase_id,
      raisedBy: query.mine ? actor.id : scope,
      sort: query.sort,
      order: query.order,
      page: query.page,
      limit: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async stats(
    actor: AuthUser,
  ): Promise<{ total: number; open: number; overdue: number; closed: number }> {
    return this.issues.stats(this.scopeRaisedBy(actor));
  }

  async detail(id: string, actor?: AuthUser): Promise<Record<string, unknown>> {
    const issue = await this.issues.findById(id);
    if (!issue) throw new AppError(ErrorCode.ISSUE_NOT_FOUND);
    if (actor) {
      const scope = this.scopeRaisedBy(actor);
      if (scope && issue.raised_by !== scope) throw new AppError(ErrorCode.ISSUE_NOT_FOUND);
    }
    return {
      ...issue,
      messages: await this.issues.messagesOf(id),
      attachments: await this.issues.attachmentsOf(id),
    };
  }

  async listForPurchase(purchaseId: string, actor: AuthUser): Promise<IssueRow[]> {
    const purchase = await this.issues.purchaseStatus(purchaseId);
    if (!purchase) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    const scope = this.scopeRaisedBy(actor);
    return this.issues.listForPurchase(purchaseId, scope);
  }

  async raise(
    purchaseId: string,
    input: RaiseIssueInput,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const purchase = await this.issues.purchaseStatus(purchaseId);
    if (!purchase) throw new AppError(ErrorCode.PURCHASE_NOT_FOUND);
    if (purchase.status === 'stopped' || purchase.status === 'completed')
      throw new AppError(ErrorCode.ISSUE_PURCHASE_CLOSED);

    const answerDays = await this.settings.get<number>('issue_answer_days', 3);
    const responseDue = await this.calendar.addWorkingDays(today(), answerDays);
    const year = new Date().getFullYear();

    const id = await this.db.transaction(async (tx) => {
      const number = await this.sequences.next(tx, 'MU', year, 5);
      const issueId = await this.issues.create(tx, {
        number,
        purchase_id: purchaseId,
        stage_no: purchase.current_stage_no,
        trade_attempt: purchase.trade_attempt,
        type: input.type,
        raised_by: actorId,
        response_due_on: responseDue,
      });
      const msgId = await this.messages.add(tx, issueId, 'problem', input.problem, actorId);
      if (input.attachment_file_ids?.length)
        await this.messages.addAttachments(tx, issueId, msgId, input.attachment_file_ids, actorId);
      await this.deadlinePauses.open(tx, purchaseId, issueId, purchase.current_stage_no);
      await this.outbox.add(tx, AGGREGATE, 'IssueRaised', { issue_id: issueId, purchase_id: purchaseId });
      await this.outbox.add(tx, 'deadline', 'DeadlinePaused', { purchase_id: purchaseId, issue_id: issueId });
      // §5b: an issue raised notifies the procurement officers who can answer it.
      await this.notifications.notify(tx, {
        kind: 'issue_raised',
        permission: 'issues:answer',
        entity_type: 'issue',
        entity_id: issueId,
        params: { purchase_id: purchaseId, issue_number: number },
        actor_id: actorId,
      });
      return issueId;
    });
    return this.detail(id);
  }

  async pick(id: string, actorId: string): Promise<Record<string, unknown>> {
    await this.db.transaction(async (tx) => {
      const issue = await this.issues.findForUpdate(tx, id);
      if (!issue) throw new AppError(ErrorCode.ISSUE_NOT_FOUND);
      if (issue.status !== 'new')
        throw new AppError(issue.picked_by ? ErrorCode.ISSUE_ALREADY_PICKED : ErrorCode.ISSUE_NOT_PICKABLE);
      await this.issues.pick(tx, id, actorId);
      await this.outbox.add(tx, AGGREGATE, 'IssuePicked', { issue_id: id, picked_by: actorId });
    });
    return this.detail(id);
  }

  async answer(id: string, input: AnswerIssueInput, actorId: string): Promise<Record<string, unknown>> {
    await this.db.transaction(async (tx) => {
      const issue = await this.issues.findForUpdate(tx, id);
      if (!issue) throw new AppError(ErrorCode.ISSUE_NOT_FOUND);
      if (issue.status !== 'in_progress') throw new AppError(ErrorCode.ISSUE_NOT_ANSWERABLE);
      const msgId = await this.messages.add(tx, id, 'solution', input.solution, actorId);
      if (input.attachment_file_ids?.length)
        await this.messages.addAttachments(tx, id, msgId, input.attachment_file_ids, actorId);
      await this.issues.markAnswered(tx, id);
      await this.deadlinePauses.resume(tx, issue);
      await this.outbox.add(tx, AGGREGATE, 'IssueAnswered', { issue_id: id, answered_by: actorId });
      await this.outbox.add(tx, 'deadline', 'DeadlineResumed', { purchase_id: issue.purchase_id, issue_id: id });
      // §5b: an answered issue notifies the person who raised it.
      await this.notifications.notify(tx, {
        kind: 'issue_answered',
        user_ids: issue.raised_by ? [issue.raised_by] : [],
        entity_type: 'issue',
        entity_id: id,
        params: { purchase_id: issue.purchase_id },
        actor_id: actorId,
      });
    });
    return this.detail(id);
  }

  async close(id: string, input: CloseIssueInput, actorId: string): Promise<Record<string, unknown>> {
    await this.db.transaction(async (tx) => {
      const issue = await this.issues.findForUpdate(tx, id);
      if (!issue) throw new AppError(ErrorCode.ISSUE_NOT_FOUND);
      if (issue.raised_by !== actorId) throw new AppError(ErrorCode.NOT_ISSUE_RAISER);
      if (issue.status !== 'answered') throw new AppError(ErrorCode.ISSUE_NOT_CLOSEABLE);
      if (input.resolved) {
        if (input.feedback)
          await this.messages.add(tx, id, 'feedback', input.feedback, actorId, true);
        await this.issues.markClosed(tx, id);
        await this.outbox.add(tx, AGGREGATE, 'IssueClosed', { issue_id: id, closed_by: actorId });
      } else {
        if (!input.feedback) throw new AppError(ErrorCode.COMMENT_REQUIRED);
        await this.messages.add(tx, id, 'feedback', input.feedback, actorId, false);
        await this.issues.reopen(tx, id);
        await this.deadlinePauses.open(tx, issue.purchase_id, id, issue.stage_no);
        await this.outbox.add(tx, AGGREGATE, 'IssueReopened', { issue_id: id, reopened_by: actorId });
        await this.outbox.add(tx, 'deadline', 'DeadlinePaused', { purchase_id: issue.purchase_id, issue_id: id });
      }
    });
    return this.detail(id);
  }

  async addMessage(
    id: string,
    input: IssueMessageInput,
    actorId: string,
  ): Promise<Record<string, unknown>> {
    const messageId = await this.db.transaction(async (tx) => {
      const issue = await this.issues.findForUpdate(tx, id);
      if (!issue) throw new AppError(ErrorCode.ISSUE_NOT_FOUND);
      if (issue.status === 'closed') throw new AppError(ErrorCode.ISSUE_CLOSED);
      const msgId = await this.messages.add(tx, id, 'comment', input.body, actorId);
      if (input.attachment_file_ids?.length)
        await this.messages.addAttachments(tx, id, msgId, input.attachment_file_ids, actorId);
      return msgId;
    });
    return { id: messageId, issue_id: id };
  }
}
