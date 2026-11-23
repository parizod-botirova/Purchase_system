import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { WorkCalendarService } from '@modules/organization/services/work-calendar.service.js';
import { NotificationsService } from '@modules/notification/services/notifications.service.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { CronProvider } from '@shared/providers/cron.provider.js';
import { StagesRepository } from '../repositories/stages.repository.js';

/** Per Part B §1, the role that owns each stage's current step — used to address the daily
 * deadline reminders (FEAT-04 §5b "deadline in 1 working day / deadline passed"). */
const STAGE_OWNER_PERMISSION: Record<number, string> = {
  2: 'purchases:update:reference_price',
  3: 'checkpoints:mark:lot_available',
  4: 'checkpoints:mark:deposit_sent',
  5: 'checkpoints:mark:legal_review',
  6: 'checkpoints:mark:contract_account_closed',
  7: 'purchases:update:delivery_date',
  8: 'checkpoints:mark:goods_arrived',
  9: 'checkpoints:mark:invoice_closed',
  10: 'checkpoints:mark:purchase_completed',
};

function todayTashkent(): string {
  return new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);
}

/** The daily deadline-reminder job (FEAT-04 §5b): the one §5b trigger that is time-based
 * rather than action-based. Runs at 08:00 Tashkent and notifies each active purchase's
 * current-stage owners when the stage deadline is one working day away or has passed. */
@Injectable()
export class DeadlinesService implements OnModuleInit {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly purchaseStages: StagesRepository,
    private readonly calendar: WorkCalendarService,
    private readonly notifications: NotificationsService,
    private readonly cron: CronProvider,
  ) {}

  onModuleInit(): void {
    this.cron.register('deadline_reminders', '0 8 * * *', async () => {
      await this.notifyDeadlines();
    });
  }

  /** Notify the current-stage owners of purchases due within one working day (or overdue).
   * Returns the number of notification rows created. */
  async notifyDeadlines(): Promise<number> {
    const today = todayTashkent();
    const soonTarget = await this.calendar.addWorkingDays(today, 1);
    const rows = await this.purchaseStages.dueStagePurchases(soonTarget);
    let sent = 0;
    for (const r of rows) {
      const permission = STAGE_OWNER_PERMISSION[r.current_stage_no];
      if (!permission) continue;
      const kind = r.due_on < today ? 'deadline_passed' : 'deadline_soon';
      const ids = await this.db.transaction((tx) =>
        this.notifications.notify(tx, {
          kind,
          permission,
          entity_type: 'purchase',
          entity_id: r.id,
          params: { stage_no: r.current_stage_no, due_on: r.due_on },
        }),
      );
      sent += ids.length;
    }
    return sent;
  }
}
