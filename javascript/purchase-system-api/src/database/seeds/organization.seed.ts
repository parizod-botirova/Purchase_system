import type { Sql } from '@shared/types/sql.types.js';
import type { Seed } from './index.js';

/** Shared position types (Part B §7). `head` is also inserted by the 003 migration. */
const POSITION_TYPES: Array<{ code: string; uz: string; ru: string; en: string }> = [
  { code: 'head', uz: 'Rahbar', ru: 'Руководитель', en: 'Head' },
  { code: 'deputy_head', uz: "O'rinbosar", ru: 'Заместитель', en: 'Deputy head' },
  { code: 'chief_specialist', uz: 'Bosh mutaxassis', ru: 'Главный специалист', en: 'Chief specialist' },
  { code: 'leading_specialist', uz: 'Yetakchi mutaxassis', ru: 'Ведущий специалист', en: 'Leading specialist' },
  { code: 'specialist', uz: 'Mutaxassis', ru: 'Специалист', en: 'Specialist' },
];

/**
 * 2026 public holidays of Uzbekistan (Figma 14). Religious holidays follow the lunar
 * calendar — the dates marked `(taxminiy)` are approximate and must be confirmed yearly.
 */
const HOLIDAYS_2026: Array<{ date: string; uz: string; ru: string; en: string }> = [
  { date: '2026-01-01', uz: 'Yangi yil', ru: 'Новый год', en: 'New Year' },
  { date: '2026-03-08', uz: 'Xotin-qizlar kuni', ru: 'Международный женский день', en: "International Women's Day" },
  { date: '2026-03-21', uz: "Navro'z bayrami", ru: 'Навруз', en: 'Nowruz' },
  { date: '2026-05-09', uz: 'Xotira va qadrlash kuni', ru: 'День памяти и почестей', en: 'Day of Remembrance and Honour' },
  { date: '2026-09-01', uz: 'Mustaqillik kuni', ru: 'День независимости', en: 'Independence Day' },
  { date: '2026-10-01', uz: "O'qituvchi va murabbiylar kuni", ru: 'День учителя и наставника', en: "Teachers' and Instructors' Day" },
  { date: '2026-12-08', uz: 'Konstitutsiya kuni', ru: 'День Конституции', en: 'Constitution Day' },
  { date: '2026-03-20', uz: "Ro'za hayit (taxminiy)", ru: 'Ураза-байрам (прибл.)', en: 'Eid al-Fitr (approx.)' },
  { date: '2026-05-27', uz: 'Qurbon hayit (taxminiy)', ru: 'Курбан-байрам (прибл.)', en: 'Eid al-Adha (approx.)' },
];

/**
 * Organization seed (FEAT-02): the single company row, the position-type catalog,
 * the `work_week_days` setting and the 2026 work calendar. Idempotent.
 */
export const organizationSeed: Seed = {
  name: 'organization',
  async run(tx: Sql) {
    await tx.query(
      `INSERT INTO organization (name_uz, name_ru, name_en, legal_name, stir, address)
       VALUES ('Unicon.uz', 'Unicon.uz', 'Unicon.uz',
               'UNICON.UZ ilmiy-texnik va marketing tadqiqotlari markazi', '201122919',
               'Toshkent sh., Amir Temur ko''chasi, 108')
       ON CONFLICT (singleton) DO NOTHING`,
    );

    await tx.query(
      `INSERT INTO position_types (code, name_uz, name_ru, name_en)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])
       ON CONFLICT (code) DO NOTHING`,
      [
        POSITION_TYPES.map((t) => t.code),
        POSITION_TYPES.map((t) => t.uz),
        POSITION_TYPES.map((t) => t.ru),
        POSITION_TYPES.map((t) => t.en),
      ],
    );

    await tx.query(
      `INSERT INTO settings (code, value) VALUES ('work_week_days', '5'::jsonb)
       ON CONFLICT (code) DO NOTHING`,
    );

    await tx.query(
      `INSERT INTO work_calendar_days (day_date, kind, name_uz, name_ru, name_en)
       SELECT d::date, 'holiday', uz, ru, en
         FROM unnest($1::text[], $2::text[], $3::text[], $4::text[]) AS h(d, uz, ru, en)
       ON CONFLICT (day_date) DO NOTHING`,
      [
        HOLIDAYS_2026.map((h) => h.date),
        HOLIDAYS_2026.map((h) => h.uz),
        HOLIDAYS_2026.map((h) => h.ru),
        HOLIDAYS_2026.map((h) => h.en),
      ],
    );
  },
};
