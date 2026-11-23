import { z } from 'zod'

const optionalText = z.string().trim().optional().or(z.literal(''))

export const orgSchema = z.object({
  name_uz: z.string().trim().min(1),
  name_ru: optionalText,
  name_en: optionalText,
  legal_name: optionalText,
  stir: z.string().regex(/^\d{9}$/),
  address: optionalText,
})

export const departmentSchema = z.object({
  name_uz: z.string().trim().min(1),
  name_ru: optionalText,
  name_en: optionalText,
  description: optionalText,
})

export const positionTypeSchema = z.object({
  code: z.string().regex(/^[a-z][a-z0-9_]*$/),
  name_uz: z.string().trim().min(1),
  name_ru: optionalText,
  name_en: optionalText,
})

export const positionSchema = z.object({
  position_type_id: z.string().min(1),
  name_uz: z.string().trim().min(1),
  name_ru: optionalText,
  name_en: optionalText,
  is_head: z.boolean(),
})

export const calendarDaySchema = z.object({
  kind: z.enum(['holiday', 'day_off', 'working_day']),
  name_uz: optionalText,
  name_ru: optionalText,
  name_en: optionalText,
})
