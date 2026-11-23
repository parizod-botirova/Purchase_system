import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Cron } from 'croner';
import { env } from '@configs/env.js';

/** Scheduled jobs in company time (Asia/Tashkent). Modules register their jobs at boot. */
@Injectable()
export class CronProvider implements OnModuleDestroy {
  private readonly logger = new Logger(CronProvider.name);
  private readonly jobs = new Map<string, Cron>();

  /** e.g. `register('deadline_reminders', '0 8 * * *', fn)` → every day at 08:00 Tashkent time. */
  register(name: string, pattern: string, handler: () => Promise<void>): Cron {
    if (this.jobs.has(name))
      throw new Error(`cron job ${name} already registered`);
    const job = new Cron(
      pattern,
      {
        name,
        timezone: env().APP_TIMEZONE,
        protect: true,
        paused: env().NODE_ENV === 'test',
      },
      async () => {
        try {
          await handler();
        } catch (err) {
          this.logger.error(`cron ${name} failed: ${(err as Error).message}`);
        }
      },
    );
    this.jobs.set(name, job);
    return job;
  }

  list(): { name: string; next_run: Date | null }[] {
    return [...this.jobs.entries()].map(([name, job]) => ({
      name,
      next_run: job.nextRun(),
    }));
  }

  onModuleDestroy(): void {
    for (const job of this.jobs.values()) job.stop();
  }
}
