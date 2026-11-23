import { z } from 'zod';

const profileFields = {
  last_name: z.string().trim().min(1),
  first_name: z.string().trim().min(1),
  middle_name: z.string().trim().min(1).nullable().optional(),
  phone: z.string().trim().min(1).nullable().optional(),
  email: z.email().nullable().optional(),
};

/** `GET /users` query. */
export const listUsersQuerySchema = z.object({
  status: z.enum(['active', 'inactive']).optional(),
  role: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  sort: z.enum(['number', 'created_at', 'status']).default('created_at'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

/** `POST /users` body. `position_id` added in FEAT-02 (required). */
export const createUserSchema = z.object({
  role_id: z.uuid(),
  position_id: z.uuid(),
  temp_password: z.string().min(1),
  locale: z.enum(['uz', 'ru', 'en']).default('uz'),
  ...profileFields,
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

/** `PATCH /users/:id` body (full profile replace + position + optimistic-lock version). */
export const updateUserSchema = z.object({
  version: z.coerce.number().int().min(1),
  position_id: z.uuid(),
  ...profileFields,
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

/** `PATCH /users/:id/status` body. */
export const userStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
  reason: z.string().trim().min(1).optional(),
});
export type UserStatusInput = z.infer<typeof userStatusSchema>;

/** `PUT /users/:id/roles` body. */
export const userRolesSchema = z.object({
  role_ids: z.array(z.uuid()).min(1),
});
export type UserRolesInput = z.infer<typeof userRolesSchema>;

/** `POST /users/:id/password-reset` body. */
export const passwordResetSchema = z.object({
  temp_password: z.string().min(1),
});
export type PasswordResetInput = z.infer<typeof passwordResetSchema>;
