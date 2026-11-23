import { z } from 'zod'

const optionalText = z.string().trim().optional().or(z.literal(''))

export const createUserSchema = z.object({
  role_id: z.string().min(1),
  position_id: z.string().min(1),
  last_name: z.string().trim().min(1),
  first_name: z.string().trim().min(1),
  middle_name: optionalText,
  phone: optionalText,
  email: z.union([z.email(), z.literal('')]).optional(),
  locale: z.enum(['uz', 'ru', 'en']),
  temp_password: z.string().min(8),
})
export type CreateUserInput = z.infer<typeof createUserSchema>

export const editUserSchema = z.object({
  last_name: z.string().trim().min(1),
  first_name: z.string().trim().min(1),
  middle_name: optionalText,
  phone: optionalText,
  email: z.union([z.email(), z.literal('')]).optional(),
})
export type EditUserInput = z.infer<typeof editUserSchema>
