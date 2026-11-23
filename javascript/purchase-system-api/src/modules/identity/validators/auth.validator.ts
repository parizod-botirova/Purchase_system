import { z } from 'zod';

/** `POST /auth/sign-in` body. */
export const signInSchema = z.object({
  user_id: z.string().trim().min(1),
  password: z.string().min(1),
});
export type SignInInput = z.infer<typeof signInSchema>;

/** `POST /auth/refresh` body. */
export const refreshSchema = z.object({
  refresh_token: z.string().min(1),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

/** `POST /auth/change-password` body. */
export const changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(1),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** `PATCH /auth/me/settings` body. */
export const meSettingsSchema = z.object({
  locale: z.enum(['uz', 'ru', 'en']),
});
export type MeSettingsInput = z.infer<typeof meSettingsSchema>;

/** Blank optional strings arrive as "" from the form; store them as NULL. */
const emptyToNull = (v: unknown): unknown =>
  typeof v === 'string' && v.trim() === '' ? null : v;

/** `PATCH /auth/me` body — the fields a user may edit on their own profile. Identifiers, status,
 * position and roles are administrator-owned and are not accepted here. Phone follows Part A §4
 * (E.164 `+998` + 9 digits). */
export const updateMeSchema = z.object({
  last_name: z.string().trim().min(1).max(100),
  first_name: z.string().trim().min(1).max(100),
  middle_name: z.preprocess(emptyToNull, z.string().trim().max(100).nullable()),
  phone: z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .regex(/^\+998\d{9}$/)
      .nullable(),
  ),
  email: z.preprocess(emptyToNull, z.string().trim().email().max(255).nullable()),
});
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

/** `PUT /auth/signature` body — the user's E-IMZO certificate metadata (no key material). STIR
 * (9 digits) and PINFL (14 digits) per Part A §4; dates are `YYYY-MM-DD`. */
const dateStr = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/);
export const upsertSignatureSchema = z
  .object({
    serial_number: z.string().trim().min(1).max(200),
    full_name: z.string().trim().min(1).max(200),
    tin: z
      .string()
      .trim()
      .regex(/^\d{9}$/),
    pinfl: z
      .string()
      .trim()
      .regex(/^\d{14}$/),
    valid_from: dateStr,
    valid_to: dateStr,
  })
  .refine((v) => v.valid_to >= v.valid_from, { message: 'valid_range', path: ['valid_to'] });
export type UpsertSignatureInput = z.infer<typeof upsertSignatureSchema>;
