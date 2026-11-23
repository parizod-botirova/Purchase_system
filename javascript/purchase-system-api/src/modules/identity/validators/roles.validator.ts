import { z } from 'zod';

const code = z.string().regex(/^[a-z][a-z0-9_]*$/, 'invalid role code');
const idPrefix = z.string().regex(/^[A-Z]{2}$/, 'id_prefix must be two uppercase letters');

/** `POST /roles` body. */
export const createRoleSchema = z.object({
  code,
  id_prefix: idPrefix,
  name_uz: z.string().trim().min(1),
  name_ru: z.string().trim().min(1).nullable().optional(),
  name_en: z.string().trim().min(1).nullable().optional(),
  copied_from_role_id: z.uuid().optional(),
});
export type CreateRoleInput = z.infer<typeof createRoleSchema>;

/** `PATCH /roles/:id` body (partial; code/id_prefix locked for system roles). */
export const updateRoleSchema = z.object({
  code: code.optional(),
  id_prefix: idPrefix.optional(),
  name_uz: z.string().trim().min(1).optional(),
  name_ru: z.string().trim().min(1).nullable().optional(),
  name_en: z.string().trim().min(1).nullable().optional(),
});
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;

/** `PUT /roles/:id/permissions` body (the full replacement set; may be empty). */
export const rolePermissionsSchema = z.object({
  permission_codes: z.array(z.string().trim().min(1)),
});
export type RolePermissionsInput = z.infer<typeof rolePermissionsSchema>;
