import { z } from 'zod';

/** `GET /notifications` query: own feed, newest first, optional unread filter. */
export const listNotificationsQuerySchema = z.object({
  unread: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

/** `PATCH /notifications/preferences` body — per-kind in-app toggles. */
export const updatePreferencesSchema = z.object({
  preferences: z
    .array(
      z.object({
        kind: z.enum([
          'step_assigned',
          'purchase_returned',
          'issue_raised',
          'issue_answered',
          'deadline_soon',
          'deadline_passed',
          'plan_decision_proposed',
          'plan_decision_made',
          'plan_items_overdue',
        ]),
        in_app: z.boolean(),
      }),
    )
    .min(1),
});
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
