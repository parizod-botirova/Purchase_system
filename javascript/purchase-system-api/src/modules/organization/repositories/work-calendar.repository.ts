import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type {
  CalendarDayKind,
  CalendarDayRow,
} from '../entities/organization.entity.js';

/** Work-calendar exception rows (holidays, extra days off, transferred working days). */
@Injectable()
export class WorkCalendarRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async listYear(year: number): Promise<CalendarDayRow[]> {
    return this.db.query<CalendarDayRow[]>(
      `SELECT to_char(day_date, 'YYYY-MM-DD') AS day_date, kind, name_uz, name_ru, name_en
         FROM work_calendar_days
        WHERE day_date >= make_date($1, 1, 1) AND day_date <= make_date($1, 12, 31)
        ORDER BY day_date`,
      [year],
    );
  }

  /** The exceptions in `[from, to]` as a date → kind map (for the working-day maths). */
  async exceptionsInRange(
    from: string,
    to: string,
  ): Promise<Map<string, CalendarDayKind>> {
    const rows = await this.db.query<{ day_date: string; kind: CalendarDayKind }[]>(
      `SELECT to_char(day_date, 'YYYY-MM-DD') AS day_date, kind
         FROM work_calendar_days WHERE day_date >= $1::date AND day_date <= $2::date`,
      [from, to],
    );
    return new Map(rows.map((r) => [r.day_date, r.kind]));
  }

  async upsertDay(
    date: string,
    kind: CalendarDayKind,
    names: { name_uz: string | null; name_ru: string | null; name_en: string | null },
    actorId: string,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO work_calendar_days (day_date, kind, name_uz, name_ru, name_en, updated_by)
       VALUES ($1::date, $2, $3, $4, $5, $6)
       ON CONFLICT (day_date) DO UPDATE
         SET kind = EXCLUDED.kind, name_uz = EXCLUDED.name_uz,
             name_ru = EXCLUDED.name_ru, name_en = EXCLUDED.name_en,
             updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [date, kind, names.name_uz, names.name_ru, names.name_en, actorId],
    );
  }

  /** Delete one exception; returns false when the date had none. */
  async deleteDay(date: string): Promise<boolean> {
    const rows = await this.db.query<{ day_date: string }[]>(
      `SELECT day_date FROM work_calendar_days WHERE day_date = $1::date`,
      [date],
    );
    if (rows.length === 0) return false;
    await this.db.query(`DELETE FROM work_calendar_days WHERE day_date = $1::date`, [date]);
    return true;
  }
}
