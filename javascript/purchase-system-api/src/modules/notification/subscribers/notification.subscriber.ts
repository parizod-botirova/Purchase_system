import { Injectable } from '@nestjs/common';
import type { Sql } from '@shared/types/sql.types.js';
import { NotificationsService, type NotifyInput } from '../services/notifications.service.js';

/**
 * Hook point for the Part B §5b triggers. The business modules (FEAT-07 procurement,
 * FEAT-08 issue) call `handle` from inside their transaction when a §5b event fires; this
 * maps the event to the right `notify` call. The fixed triggers (returned / issue raised /
 * issue answered / deadline soon / deadline passed) carry their permission here; the
 * step-handover trigger (`step_assigned`) resolves the next step's permission in FEAT-07
 * and passes it through unchanged.
 *
 * Not subscribed to Kafka yet — the §5b business events do not exist until FEAT-07/08.
 */
@Injectable()
export class NotificationSubscriber {
  constructor(private readonly notifications: NotificationsService) {}

  /** The §5b triggers whose recipient permission is fixed (not step-dependent). */
  static readonly FIXED_TRIGGERS = {
    purchase_returned: 'purchases:create',
    issue_raised: 'issues:answer',
    issue_answered: 'issues:read:own',
  } as const;

  async handle(tx: Sql, input: NotifyInput): Promise<string[]> {
    return this.notifications.notify(tx, input);
  }
}
