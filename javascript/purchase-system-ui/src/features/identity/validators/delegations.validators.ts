import { z } from 'zod'

export const createDelegationSchema = z
  .object({
    user_id: z.string().min(1),
    delegate_id: z.string().min(1),
    starts_on: z.string().min(1),
    ends_on: z.string().min(1),
    reason: z.string().trim().min(1),
  })
  .refine((d) => d.ends_on >= d.starts_on, {
    path: ['ends_on'],
    message: 'date_order',
  })
  .refine((d) => d.user_id !== d.delegate_id, {
    path: ['delegate_id'],
    message: 'self',
  })
export type CreateDelegationInput = z.infer<typeof createDelegationSchema>
