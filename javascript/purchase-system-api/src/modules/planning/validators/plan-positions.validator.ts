import { z } from 'zod';

const name = z.string().trim().min(1);
const nameOptional = z.string().trim().min(1).nullable().optional();
const amount = z.coerce.number().int().min(0);
/** "60 dona" — free text, as the department wrote it (Figma "Miqdori"). */
const quantity = z.string().trim().min(1).max(100).nullable().optional();

const quarterItem = z.object({
  quarter: z.coerce.number().int().min(1).max(4),
  planned_amount_minor: amount,
});

/** The 1–4 quarterly items; quarters must be distinct. */
const quarterItems = z
  .array(quarterItem)
  .min(1)
  .max(4)
  .refine((items) => new Set(items.map((i) => i.quarter)).size === items.length, {
    message: 'quarters must be distinct',
    path: ['items'],
  });

/** `GET /plan-positions` query. */
export const listPlanPositionsQuerySchema = z.object({
  plan_year_id: z.uuid().optional(),
  department_id: z.uuid().optional(),
  status: z.enum(['draft', 'approved', 'cancelled']).optional(),
  search: z.string().trim().min(1).optional(),
  unplanned: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  /** Only positions with at least one overdue item (quarter ended, no purchase, no decision). */
  overdue: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  /** Only positions with an item a purchase can start on now ("Xarid boshlash" picker). */
  startable: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z.enum(['number', 'status']).default('number'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListPlanPositionsQuery = z.infer<typeof listPlanPositionsQuerySchema>;

/** `GET /plan-positions/stats` query. */
export const statsPlanPositionsQuerySchema = z.object({
  plan_year_id: z.uuid().optional(),
});
export type StatsPlanPositionsQuery = z.infer<typeof statsPlanPositionsQuerySchema>;

/** `POST /plan-positions` body. The quarterly items must sum to `estimated_amount_minor`. */
export const createPlanPositionSchema = z.object({
  plan_year_id: z.uuid(),
  department_id: z.uuid(),
  name_uz: name,
  name_ru: nameOptional,
  name_en: nameOptional,
  quantity,
  estimated_amount_minor: amount,
  items: quarterItems,
});
export type CreatePlanPositionInput = z.infer<typeof createPlanPositionSchema>;

/** `PATCH /plan-positions/:id` body (draft only). If the amount or items change, both are required. */
export const updatePlanPositionSchema = z
  .object({
    name_uz: name.optional(),
    name_ru: nameOptional,
    name_en: nameOptional,
    quantity,
    department_id: z.uuid().optional(),
    estimated_amount_minor: amount.optional(),
    items: quarterItems.optional(),
  })
  .refine((d) => (d.estimated_amount_minor === undefined) === (d.items === undefined), {
    message: 'estimated_amount_minor and items must be changed together',
    path: ['items'],
  });
export type UpdatePlanPositionInput = z.infer<typeof updatePlanPositionSchema>;

/** `POST /plan-positions/:id/cancel` body (reason enforced in the service → REASON_REQUIRED). */
export const cancelPlanPositionSchema = z.object({
  reason: z.string().trim().optional(),
});
export type CancelPlanPositionInput = z.infer<typeof cancelPlanPositionSchema>;
