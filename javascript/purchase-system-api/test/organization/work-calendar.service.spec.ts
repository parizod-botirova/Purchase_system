import { WorkCalendarService } from '../../src/modules/organization/services/work-calendar.service.js';

/**
 * FEAT-02 — working-day maths (Part B §4), unit-tested with faked calendar + settings so the
 * weekend / holiday / transferred-working-day rules are exercised without a database.
 * work_week_days = 5 (Mon–Fri working, Sat/Sun off); a `holiday`/`day_off` exception is never
 * working; a `working_day` exception makes a weekend day working (a transferred working day).
 */
function dow(d: string): number {
  return new Date(`${d}T00:00:00Z`).getUTCDay(); // 0 = Sun
}
function addDays(d: string, n: number): string {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

describe('WorkCalendarService — working-day maths (unit)', () => {
  // a known Monday, then the surrounding days of two weeks
  let mon = '2099-01-01';
  while (dow(mon) !== 1) mon = addDays(mon, 1);
  const tue = addDays(mon, 1);
  const wed = addDays(mon, 2); // seeded as a holiday
  const thu = addDays(mon, 3);
  const fri = addDays(mon, 4);
  const sat = addDays(mon, 5);
  const sun = addDays(mon, 6);
  const mon2 = addDays(mon, 7);
  const fri2 = addDays(mon2, 4);
  const sat2 = addDays(mon2, 5); // seeded as a transferred working day
  const mon3 = addDays(mon, 14);

  const exceptions = new Map<string, string>([
    [wed, 'holiday'],
    [sat2, 'working_day'],
  ]);
  const service = new WorkCalendarService(
    {} as never,
    { exceptionsInRange: async () => exceptions } as never,
    { get: async () => 5 } as never,
    {} as never,
  );

  it('isWorkingDay: weekday yes, weekend no, holiday no, transferred Saturday yes', async () => {
    expect(await service.isWorkingDay(mon)).toBe(true);
    expect(await service.isWorkingDay(wed)).toBe(false); // holiday on a weekday
    expect(await service.isWorkingDay(sat)).toBe(false); // ordinary weekend
    expect(await service.isWorkingDay(sun)).toBe(false);
    expect(await service.isWorkingDay(sat2)).toBe(true); // transferred working day
  });

  it('addWorkingDays skips weekends and holidays, counts transferred days', async () => {
    expect(await service.addWorkingDays(mon, 1)).toBe(tue);
    expect(await service.addWorkingDays(tue, 1)).toBe(thu); // Wed holiday skipped
    expect(await service.addWorkingDays(fri, 1)).toBe(mon2); // Sat+Sun skipped
    expect(await service.addWorkingDays(fri2, 1)).toBe(sat2); // transferred Saturday counts
    expect(await service.addWorkingDays(sat2, 1)).toBe(mon3); // Sun after it skipped
    expect(await service.addWorkingDays(mon, 0)).toBe(mon); // n <= 0 is a no-op
  });

  it('countWorkingDays excludes weekends/holidays over (from, to]', async () => {
    expect(await service.countWorkingDays(mon, fri)).toBe(3); // tue, thu, fri (wed holiday out)
    expect(await service.countWorkingDays(fri, mon2)).toBe(1); // only mon2 (sat/sun out)
    expect(await service.countWorkingDays(mon, mon)).toBe(0);
  });
});
