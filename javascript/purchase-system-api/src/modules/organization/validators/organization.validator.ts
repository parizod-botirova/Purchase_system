import { z } from 'zod';

const name = z.string().trim().min(1);
const nameOptional = z.string().trim().min(1).nullable().optional();

/** `PATCH /organization` body (partial; STIR is 9 digits). */
export const updateOrganizationSchema = z.object({
  name_uz: name.optional(),
  name_ru: nameOptional,
  name_en: nameOptional,
  legal_name: nameOptional,
  stir: z
    .string()
    .regex(/^[0-9]{9}$/, 'STIR must be 9 digits')
    .nullable()
    .optional(),
  address: nameOptional,
});
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
