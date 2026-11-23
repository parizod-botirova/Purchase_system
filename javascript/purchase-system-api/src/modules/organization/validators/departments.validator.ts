import { z } from 'zod';

const name = z.string().trim().min(1);
const nameOptional = z.string().trim().min(1).nullable().optional();

/** `GET /departments` query. */
export const listDepartmentsQuerySchema = z.object({
  search: z.string().trim().min(1).optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z.enum(['name_uz', 'slug', 'created_at']).default('name_uz'),
  order: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListDepartmentsQuery = z.infer<typeof listDepartmentsQuerySchema>;

/** `POST /departments` body (slug is generated from name_uz, never supplied). */
export const createDepartmentSchema = z.object({
  name_uz: name,
  name_ru: nameOptional,
  name_en: nameOptional,
  description_uz: nameOptional,
  description_ru: nameOptional,
  description_en: nameOptional,
});
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;

/** `PATCH /departments/:id` body (names/description + deactivate; slug never changes). */
export const updateDepartmentSchema = z.object({
  name_uz: name.optional(),
  name_ru: nameOptional,
  name_en: nameOptional,
  description_uz: nameOptional,
  description_ru: nameOptional,
  description_en: nameOptional,
  is_active: z.boolean().optional(),
});
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
