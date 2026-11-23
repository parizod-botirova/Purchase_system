import { z } from 'zod'

export const signInSchema = z.object({
  user_id: z.string().trim().min(1),
  password: z.string().min(1),
})
export type SignInInput = z.infer<typeof signInSchema>

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1),
    // Match the server policy (PasswordService): min 8, at least one letter and one digit.
    new_password: z
      .string()
      .min(8)
      .regex(/[A-Za-z]/)
      .regex(/[0-9]/),
    confirm: z.string().min(1),
  })
  .refine((d) => d.new_password === d.confirm, {
    path: ['confirm'],
    message: 'mismatch',
  })
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
