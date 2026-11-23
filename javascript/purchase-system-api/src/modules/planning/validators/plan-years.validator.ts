import { z } from 'zod';

/** `POST /plan-years` body. */
export const createPlanYearSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
});
export type CreatePlanYearInput = z.infer<typeof createPlanYearSchema>;
