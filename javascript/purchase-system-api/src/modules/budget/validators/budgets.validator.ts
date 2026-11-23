import { z } from 'zod';

const year = z.coerce.number().int().min(2000).max(2100);
const amount = z.coerce.number().int().min(0);

/** `GET /budgets` and `GET /budgets/:department_id` query; `year` defaults to the current year. */
export const budgetQuerySchema = z.object({
  year: year.optional(),
});
export type BudgetQuery = z.infer<typeof budgetQuerySchema>;

/** `PUT /budgets/:department_id/cap` body; `cap_amount_minor: null` clears the cap. */
export const setCapSchema = z.object({
  year: year.optional(),
  cap_amount_minor: amount.nullable(),
});
export type SetCapInput = z.infer<typeof setCapSchema>;

/** `PUT /budgets/:department_id/code` body; `budget_code: null` clears the code. */
export const setCodeSchema = z.object({
  year: year.optional(),
  budget_code: z.string().trim().min(1).max(64).nullable(),
});
export type SetCodeInput = z.infer<typeof setCodeSchema>;
