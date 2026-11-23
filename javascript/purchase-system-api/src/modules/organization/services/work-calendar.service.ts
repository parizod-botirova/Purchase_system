import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { SettingsService } from '@modules/core/services/settings.service.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type {
  CalendarDayKind,
  CalendarDayRow,
} from '../entities/organization.entity.js';
import { WorkCalendarRepository } from '../repositories/work-calendar.repository.js';
import type { UpsertCalendarDayInput } from '../validators/calendar.validator.js';

const AGGREGATE = 'calendar';

/** Add `n` days to a `YYYY-MM-DD` date (UTC maths; dates carry no time). */
function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday. */
function dayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/**
 * Working-day calendar (FEAT-02). A day is working if it is a weekday inside
 * `work_week_days` and not a `holiday`/`day_off`, or if it is marked `working_day`
 * (Asia/Tashkent calendar dates). Other modules use `isWorkingDay`, `addWorkingDays`
 * and `countWorkingDays`.
 */
@Injectable()
export class WorkCalendarService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly calendar: WorkCalendarRepository,
    private readonly settings: SettingsService,
    private readonly outbox: OutboxRepository,
  ) {}

  private workingWith(
    date: string,
    exceptions: Map<string, CalendarDayKind>,
    workWeekDays: number,
  ): boolean {
    const kind = exceptions.get(date);
    if (kind === 'working_day') return true;
    if (kind === 'holiday' || kind === 'day_off') return false;
    const dow = dayOfWeek(date); // 0 = Sun
    return dow >= 1 && dow <= workWeekDays;
  }

  private async workWeekDays(): Promise<number> {
    return this.settings.get<number>('work_week_days', 5);
  }

  async isWorkingDay(date: string): Promise<boolean> {
    const [ex, wwd] = await Promise.all([
      this.calendar.exceptionsInRange(date, date),
      this.workWeekDays(),
    ]);
    return this.workingWith(date, ex, wwd);
  }

  /** The n-th working day strictly after `date`. */
  async addWorkingDays(date: string, n: number): Promise<string> {
    if (n <= 0) return date;
    const wwd = await this.workWeekDays();
    let windowEnd = addDays(date, n * 3 + 40);
    let ex = await this.calendar.exceptionsInRange(date, windowEnd);
    let remaining = n;
    let cur = date;
    while (remaining > 0) {
      cur = addDays(cur, 1);
      if (cur > windowEnd) {
        windowEnd = addDays(cur, n * 3 + 40);
        ex = await this.calendar.exceptionsInRange(cur, windowEnd);
      }
      if (this.workingWith(cur, ex, wwd)) remaining -= 1;
    }
    return cur;
  }

  /** Working days in the half-open range `(from, to]` (0 when `to <= from`). */
  async countWorkingDays(from: string, to: string): Promise<number> {
    if (to <= from) return 0;
    const [ex, wwd] = await Promise.all([
      this.calendar.exceptionsInRange(from, to),
      this.workWeekDays(),
    ]);
    let count = 0;
    let cur = addDays(from, 1);
    while (cur <= to) {
      if (this.workingWith(cur, ex, wwd)) count += 1;
      cur = addDays(cur, 1);
    }
    return count;
  }

  // --- API ---

  listYear(year: number): Promise<CalendarDayRow[]> {
    return this.calendar.listYear(year);
  }

  async upsertDay(
    date: string,
    input: UpsertCalendarDayInput,
    actorId: string,
  ): Promise<CalendarDayRow> {
    await this.calendar.upsertDay(
      date,
      input.kind,
      {
        name_uz: input.name_uz ?? null,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
      },
      actorId,
    );
    await this.db.transaction((tx) =>
      this.outbox.add(tx, AGGREGATE, 'CalendarDayChanged', { day_date: date }),
    );
    return {
      day_date: date,
      kind: input.kind,
      name_uz: input.name_uz ?? null,
      name_ru: input.name_ru ?? null,
      name_en: input.name_en ?? null,
    };
  }

  async deleteDay(date: string): Promise<void> {
    const deleted = await this.calendar.deleteDay(date);
    if (!deleted) throw new AppError(ErrorCode.CALENDAR_DAY_NOT_FOUND);
    await this.db.transaction((tx) =>
      this.outbox.add(tx, AGGREGATE, 'CalendarDayChanged', { day_date: date }),
    );
  }
}
