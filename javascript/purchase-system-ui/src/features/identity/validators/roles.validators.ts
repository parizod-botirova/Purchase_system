import { z } from 'zod'

export const createRoleSchema = z.object({
  code: z.string().regex(/^[a-z][a-z0-9_]*$/, 'code'),
  id_prefix: z.string().regex(/^[A-Z]{2}$/, 'prefix'),
  name_uz: z.string().trim().min(1),
  name_ru: z.string().trim().optional().or(z.literal('')),
  name_en: z.string().trim().optional().or(z.literal('')),
  copied_from_role_id: z.string().optional().or(z.literal('')),
})
export type CreateRoleInput = z.infer<typeof createRoleSchema>

export const editRoleSchema = z.object({
  name_uz: z.string().trim().min(1),
  name_ru: z.string().trim().optional().or(z.literal('')),
  name_en: z.string().trim().optional().or(z.literal('')),
})
export type EditRoleInput = z.infer<typeof editRoleSchema>
