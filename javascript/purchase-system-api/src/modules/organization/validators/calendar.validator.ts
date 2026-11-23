import { z } from 'zod';

const nameOptional = z.string().trim().min(1).nullable().optional();

/** `GET /calendar` query. */
export const calendarYearQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
});
export type CalendarYearQuery = z.infer<typeof calendarYearQuerySchema>;

/** `PUT /calendar/days/:date` body. */
export const upsertCalendarDaySchema = z.object({
  kind: z.enum(['holiday', 'day_off', 'working_day']),
  name_uz: nameOptional,
  name_ru: nameOptional,
  name_en: nameOptional,
});
export type UpsertCalendarDayInput = z.infer<typeof upsertCalendarDaySchema>;

/** `GET /calendar/working-days` query (inclusive-exclusive per the service rules). */
export const workingDaysQuerySchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
});
export type WorkingDaysQuery = z.infer<typeof workingDaysQuerySchema>;

/** A calendar date path param `:date` (YYYY-MM-DD). */
export const calendarDateSchema = z.iso.date();
