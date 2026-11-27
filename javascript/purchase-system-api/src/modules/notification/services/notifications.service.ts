import { Injectable } from '@nestjs/common';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { NotificationKind, NotificationRow } from '../entities/notification.entity.js';
import { NotificationsRepository } from '../repositories/notifications.repository.js';
import type { ListNotificationsQuery } from '../validators/notifications.validator.js';

/** What a business module passes when an event should notify people. Recipients are the
 * users holding `permission` (AGENTS.md Part B §5b), narrowed to `department_id` for an
 * `:own_department` rule, never the actor. */
export interface NotifyInput {
  kind: NotificationKind;
  /** Recipients holding this permission (narrowed by `department_id`). Omit when `user_ids`
   * names the recipients directly (e.g. "the issue raiser"). */
  permission?: string;
  /** Explicit recipients, used instead of permission resolution (the actor is still excluded). */
  user_ids?: string[];
  entity_type: string | null;
  entity_id: string | null;
  params?: Record<string, unknown>;
  department_id?: string | null;
  actor_id?: string | null;
}

const AGGREGATE = 'notification';

/** The six MVP kinds, in display order (AGENTS.md Part B §5b). */
export const NOTIFICATION_KINDS: NotificationKind[] = [
  'step_assigned',
  'purchase_returned',
  'issue_raised',
  'issue_answered',
  'deadline_soon',
  'deadline_passed',
  'plan_decision_proposed',
  'plan_decision_made',
  'plan_items_overdue',
];

@Injectable()
export class NotificationsService {
  constructor(
    private readonly notifications: NotificationsRepository,
    private readonly outbox: OutboxRepository,
  ) {}

  // --- own feed (own-scoped; the signed-in user is always the recipient) ---

  async list(userId: string, query: ListNotificationsQuery): Promise<{
    items: NotificationRow[];
    page: number;
    limit: number;
    total: number;
  }> {
    const { items, total } = await this.notifications.list(
      userId,
      query.unread,
      query.page,
      query.limit,
    );
    return { items, page: query.page, limit: query.limit, total };
  }

  async unreadCount(userId: string): Promise<{ count: number }> {
    return { count: await this.notifications.unreadCount(userId) };
  }

  /** Mark one own row read. 404 if it is not the caller's; already-read is a no-op 200. */
  async markRead(userId: string, id: string): Promise<NotificationRow> {
    const existing = await this.notifications.findOwn(userId, id);
    if (!existing) throw new AppError(ErrorCode.NOTIFICATION_NOT_FOUND);
    await this.notifications.markRead(userId, id);
    return (await this.notifications.findOwn(userId, id)) ?? existing;
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const updated = await this.notifications.unreadCount(userId);
    await this.notifications.markAllRead(userId);
    return { updated };
  }

  // --- self-service preferences (own-scoped) ---

  /** All six kinds with the user's in-app toggle; a kind with no stored row defaults to on. */
  async getPreferences(
    userId: string,
  ): Promise<{ kind: NotificationKind; in_app: boolean }[]> {
    const rows = await this.notifications.getPreferences(userId);
    const map = new Map(rows.map((r) => [r.kind, r.in_app]));
    return NOTIFICATION_KINDS.map((kind) => ({ kind, in_app: map.get(kind) ?? true }));
  }

  async setPreferences(
    userId: string,
    prefs: { kind: NotificationKind; in_app: boolean }[],
  ): Promise<{ kind: NotificationKind; in_app: boolean }[]> {
    const valid = prefs.filter((p) => NOTIFICATION_KINDS.includes(p.kind));
    await this.notifications.upsertPreferences(userId, valid);
    return this.getPreferences(userId);
  }

  // --- fan-out (called by FEAT-07/08 inside their transaction) ---

  /** Resolve recipients and insert one row each in the caller's transaction, emitting
   * `NotificationCreated` so a future real-time channel can push. Returns the new ids. */
  async notify(tx: Sql, input: NotifyInput): Promise<string[]> {
    const recipientIds = input.user_ids
      ? [...new Set(input.user_ids)].filter((id) => id !== input.actor_id)
      : await this.notifications.resolveRecipients(tx, {
          permission: input.permission ?? '',
          departmentId: input.department_id ?? null,
          excludeUserId: input.actor_id ?? null,
        });
    // Honor each recipient's notification preferences: skip anyone who switched this kind off.
    const disabled = await this.notifications.disabledFor(tx, recipientIds, input.kind);
    const finalRecipients = recipientIds.filter((id) => !disabled.has(id));
    const ids = await this.notifications.insertForRecipients(tx, {
      recipientIds: finalRecipients,
      kind: input.kind,
      entityType: input.entity_type,
      entityId: input.entity_id,
      params: input.params ?? {},
    });
    if (ids.length > 0) {
      await this.outbox.add(tx, AGGREGATE, 'NotificationCreated', {
        kind: input.kind,
        entity_type: input.entity_type,
        entity_id: input.entity_id,
        notification_ids: ids,
      });
    }
    return ids;
  }
}
