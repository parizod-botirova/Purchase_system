import { z } from 'zod';

/** `GET /delegations` query. */
export const listDelegationsQuerySchema = z.object({
  active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  user_id: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListDelegationsQuery = z.infer<typeof listDelegationsQuerySchema>;

/** `POST /delegations` body. Inclusive date range; a user cannot delegate to themselves. */
export const createDelegationSchema = z
  .object({
    user_id: z.uuid(),
    delegate_id: z.uuid(),
    starts_on: z.iso.date(),
    ends_on: z.iso.date(),
    reason: z.string().trim().min(1),
  })
  .refine((d) => d.ends_on >= d.starts_on, {
    message: 'ends_on must be on or after starts_on',
    path: ['ends_on'],
  })
  .refine((d) => d.delegate_id !== d.user_id, {
    message: 'a user cannot delegate to themselves',
    path: ['delegate_id'],
  });
export type CreateDelegationInput = z.infer<typeof createDelegationSchema>;
