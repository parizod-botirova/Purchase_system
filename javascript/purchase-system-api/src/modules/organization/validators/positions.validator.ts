import { z } from 'zod';

const name = z.string().trim().min(1);
const nameOptional = z.string().trim().min(1).nullable().optional();
const code = z.string().regex(/^[a-z][a-z0-9_]*$/, 'invalid code');

/** `POST /position-types` body. */
export const createPositionTypeSchema = z.object({
  code,
  name_uz: name,
  name_ru: nameOptional,
  name_en: nameOptional,
});
export type CreatePositionTypeInput = z.infer<typeof createPositionTypeSchema>;

/** `PATCH /position-types/:id` body. */
export const updatePositionTypeSchema = z.object({
  name_uz: name.optional(),
  name_ru: nameOptional,
  name_en: nameOptional,
  is_active: z.boolean().optional(),
});
export type UpdatePositionTypeInput = z.infer<typeof updatePositionTypeSchema>;

/** `POST /departments/:id/positions` body. */
export const createPositionSchema = z.object({
  position_type_id: z.uuid(),
  name_uz: name,
  name_ru: nameOptional,
  name_en: nameOptional,
  is_head: z.boolean().default(false),
});
export type CreatePositionInput = z.infer<typeof createPositionSchema>;

/** `PATCH /positions/:id` body. */
export const updatePositionSchema = z.object({
  name_uz: name.optional(),
  name_ru: nameOptional,
  name_en: nameOptional,
  is_active: z.boolean().optional(),
});
export type UpdatePositionInput = z.infer<typeof updatePositionSchema>;
