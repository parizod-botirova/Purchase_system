import { CronProvider } from '@shared/providers/cron.provider.js';

describe('CronProvider', () => {
  it('schedules jobs in Asia/Tashkent time', () => {
    const cron = new CronProvider();
    const job = cron.register('test_daily', '0 8 * * *', async () => undefined);
    const next = job.nextRun();
    expect(next).not.toBeNull();
    // 08:00 in Tashkent (UTC+5) is 03:00 UTC.
    expect(next!.getUTCHours()).toBe(3);
    expect(cron.list().map((j) => j.name)).toEqual(['test_daily']);
    cron.onModuleDestroy();
  });

  it('refuses duplicate names', () => {
    const cron = new CronProvider();
    cron.register('dup', '0 8 * * *', async () => undefined);
    expect(() =>
      cron.register('dup', '0 9 * * *', async () => undefined),
    ).toThrow(/already registered/);
    cron.onModuleDestroy();
  });
});
