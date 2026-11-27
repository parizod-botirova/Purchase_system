import type { Sql } from '@shared/types/sql.types.js';
import type { Seed } from './index.js';

/** The 10 stages (Part B §1). day_kind: stage 6 (payment through the exchange) counts in
 * calendar days; every other stage in working days. */
const STAGES: Array<{
  no: number;
  code: string;
  uz: string;
  ru: string;
  en: string;
  day_kind: 'working_days' | 'calendar_days';
  norm: number;
}> = [
  { no: 1, code: 'tashabbus', uz: 'Tashabbus', ru: 'Инициатива', en: 'Initiation', day_kind: 'working_days', norm: 1 },
  { no: 2, code: 'plan_finance_control', uz: 'Reja va moliya nazorati', ru: 'План и финансовый контроль', en: 'Plan & finance control', day_kind: 'working_days', norm: 3 },
  { no: 3, code: 'exchange_application', uz: 'Xarid platformasiga ariza', ru: 'Заявка на бирже', en: 'Exchange application', day_kind: 'working_days', norm: 2 },
  { no: 4, code: 'exchange_trade', uz: "Garov mablag'ini o'tkazish", ru: 'Перечисление залога', en: 'Deposit transfer', day_kind: 'working_days', norm: 3 },
  { no: 5, code: 'contract', uz: 'Shartnoma', ru: 'Договор', en: 'Contract', day_kind: 'working_days', norm: 3 },
  { no: 6, code: 'exchange_payment', uz: "Shartnoma to'lovi", ru: 'Оплата по договору', en: 'Contract payment', day_kind: 'calendar_days', norm: 5 },
  { no: 7, code: 'delivery_schedule', uz: 'Yetkazish muddatini belgilash', ru: 'Срок поставки', en: 'Set delivery date', day_kind: 'working_days', norm: 2 },
  { no: 8, code: 'delivery_acceptance', uz: 'Yetkazish va qabul', ru: 'Поставка и приёмка', en: 'Delivery & acceptance', day_kind: 'working_days', norm: 5 },
  { no: 9, code: 'settlement', uz: 'Hisob-kitob tasdiqlash', ru: 'Подтверждение расчётов', en: 'Settlement', day_kind: 'working_days', norm: 3 },
  { no: 10, code: 'closure', uz: 'Jarayon yakunlash', ru: 'Завершение процесса', en: 'Closure', day_kind: 'working_days', norm: 3 },
];

/** checkpoint code → stage, names, order (Part B §1/§2). */
const CHECKPOINTS: Array<{ code: string; stage: number; uz: string; ru: string; en: string; order: number }> = [
  { code: 'references_submitted', stage: 2, uz: 'Narx manbalari kiritildi', ru: 'Референсные цены внесены', en: 'References submitted', order: 1 },
  { code: 'lot_available', stage: 3, uz: 'Lot mavjud', ru: 'Лот доступен', en: 'Lot available', order: 1 },
  { code: 'lot_applied', stage: 3, uz: 'Lotga ariza berildi', ru: 'Заявка на лот подана', en: 'Lot applied', order: 2 },
  { code: 'deposit_sent', stage: 4, uz: "Garov yuborildi", ru: 'Залог внесён', en: 'Deposit sent', order: 1 },
  { code: 'winner_determined', stage: 4, uz: "G'olib aniqlandi", ru: 'Победитель определён', en: 'Winner determined', order: 2 },
  { code: 'legal_review', stage: 5, uz: "Yuridik ko'rik", ru: 'Юридическая проверка', en: 'Legal review', order: 1 },
  { code: 'contract_uploaded', stage: 5, uz: 'Shartnoma yuklandi', ru: 'Договор загружен', en: 'Contract uploaded', order: 2 },
  { code: 'contract_account_closed', stage: 6, uz: "Shartnoma hisobi yopildi", ru: 'Счёт по договору закрыт', en: 'Contract account closed', order: 1 },
  { code: 'goods_arrived', stage: 8, uz: 'Tovar yetib keldi', ru: 'Товар поступил', en: 'Goods arrived', order: 1 },
  { code: 'goods_compliant', stage: 8, uz: 'Tovar muvofiq', ru: 'Товар соответствует', en: 'Goods compliant', order: 2 },
  { code: 'invoice_closed', stage: 9, uz: 'Hisob-faktura yopildi', ru: 'Счёт-фактура закрыт', en: 'Invoice closed', order: 1 },
  { code: 'purchase_completed', stage: 10, uz: 'Xarid yakunlandi', ru: 'Закупка завершена', en: 'Purchase completed', order: 1 },
];

/** Required documents per stage (Part B §1). */
const REQUIRED_DOCS: Array<{ stage: number; kind: string; uz: string; ru: string; en: string }> = [
  { stage: 1, kind: 'report', uz: 'Hisobot', ru: 'Отчёт', en: 'Report' },
  { stage: 1, kind: 'specification', uz: 'Spetsifikatsiya', ru: 'Спецификация', en: 'Specification' },
  { stage: 2, kind: 'price_reference', uz: 'Narx manbai', ru: 'Референс цены', en: 'Price reference' },
  { stage: 5, kind: 'contract', uz: 'Shartnoma', ru: 'Договор', en: 'Contract' },
  { stage: 8, kind: 'power_of_attorney', uz: 'Ishonchnoma', ru: 'Доверенность', en: 'Power of attorney' },
  { stage: 9, kind: 'invoice', uz: 'Hisob-faktura', ru: 'Счёт-фактура', en: 'Invoice' },
];

export const procurementSeed: Seed = {
  name: 'procurement',
  async run(tx: Sql) {
    await tx.query(
      `INSERT INTO stage_definitions (stage_no, code, name_uz, name_ru, name_en, day_kind)
       SELECT * FROM unnest($1::int[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[])
       ON CONFLICT (stage_no) DO NOTHING`,
      [
        STAGES.map((s) => s.no),
        STAGES.map((s) => s.code),
        STAGES.map((s) => s.uz),
        STAGES.map((s) => s.ru),
        STAGES.map((s) => s.en),
        STAGES.map((s) => s.day_kind),
      ],
    );
    await tx.query(
      `INSERT INTO stage_deadlines (stage_no, norm_days)
       SELECT * FROM unnest($1::int[], $2::int[])
       ON CONFLICT (stage_no) DO NOTHING`,
      [STAGES.map((s) => s.no), STAGES.map((s) => s.norm)],
    );
    await tx.query(
      `INSERT INTO checkpoint_definitions (code, stage_no, name_uz, name_ru, name_en, sort_order)
       SELECT * FROM unnest($1::text[], $2::int[], $3::text[], $4::text[], $5::text[], $6::int[])
       ON CONFLICT (code) DO NOTHING`,
      [
        CHECKPOINTS.map((c) => c.code),
        CHECKPOINTS.map((c) => c.stage),
        CHECKPOINTS.map((c) => c.uz),
        CHECKPOINTS.map((c) => c.ru),
        CHECKPOINTS.map((c) => c.en),
        CHECKPOINTS.map((c) => c.order),
      ],
    );
    await tx.query(
      `INSERT INTO stage_required_documents (stage_no, document_kind, name_uz, name_ru, name_en)
       SELECT * FROM unnest($1::int[], $2::text[], $3::text[], $4::text[], $5::text[])
       ON CONFLICT (stage_no, document_kind) DO NOTHING`,
      [
        REQUIRED_DOCS.map((d) => d.stage),
        REQUIRED_DOCS.map((d) => d.kind),
        REQUIRED_DOCS.map((d) => d.uz),
        REQUIRED_DOCS.map((d) => d.ru),
        REQUIRED_DOCS.map((d) => d.en),
      ],
    );
  },
};
