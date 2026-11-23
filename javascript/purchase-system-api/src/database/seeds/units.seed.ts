import type { Seed } from './index.js';

/** Measurement units (Part A §4, linked to MXIK). Latin `code`; names uz/ru/en. */
const UNITS: Array<{ code: string; uz: string; ru: string; en: string }> = [
  { code: 'dona', uz: 'dona', ru: 'штука', en: 'piece' },
  { code: 'kg', uz: 'kilogramm', ru: 'килограмм', en: 'kilogram' },
  { code: 'litr', uz: 'litr', ru: 'литр', en: 'litre' },
  { code: 'metr', uz: 'metr', ru: 'метр', en: 'metre' },
  { code: 'kvadrat_metr', uz: 'kvadrat metr', ru: 'квадратный метр', en: 'square metre' },
  { code: 'kub_metr', uz: 'kub metr', ru: 'кубический метр', en: 'cubic metre' },
  { code: 'komplekt', uz: 'komplekt', ru: 'комплект', en: 'set' },
  { code: 'quti', uz: 'quti', ru: 'коробка', en: 'box' },
  { code: 'tonna', uz: 'tonna', ru: 'тонна', en: 'tonne' },
  { code: 'soat', uz: 'soat', ru: 'час', en: 'hour' },
];

/** FEAT-05 seed: the units catalog and the plan-proposal-due setting. Idempotent. */
export const unitsSeed: Seed = {
  name: 'units',
  async run(tx) {
    await tx.query(
      `INSERT INTO units (code, name_uz, name_ru, name_en)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])
       ON CONFLICT (code) DO NOTHING`,
      [UNITS.map((u) => u.code), UNITS.map((u) => u.uz), UNITS.map((u) => u.ru), UNITS.map((u) => u.en)],
    );
    // Proposals due by 15 October for the next year (surfaced by FEAT-09; not hard-blocked here).
    await tx.query(
      `INSERT INTO settings (code, value) VALUES ('plan_proposal_due', '"10-15"'::jsonb)
       ON CONFLICT (code) DO NOTHING`,
    );
  },
};
