import { z } from 'zod';

/** `POST /plan-items/:id/decisions` body (XT). A move needs the target quarter. */
export const proposePlanItemDecisionSchema = z
  .object({
    kind: z.enum(['continue', 'move', 'cancel']),
    target_quarter: z.coerce.number().int().min(1).max(4).optional(),
    comment: z.string().trim().min(1),
  })
  .refine((d) => d.kind !== 'move' || d.target_quarter !== undefined, {
    message: 'target_quarter is required for a move',
    path: ['target_quarter'],
  });
export type ProposePlanItemDecisionInput = z.infer<typeof proposePlanItemDecisionSchema>;

/** `POST /plan-item-decisions/:id/approve|reject` body (BD). Reject requires the comment
 * (enforced in the service → REASON_REQUIRED). */
export const decidePlanItemDecisionSchema = z.object({
  comment: z.string().trim().min(1).optional(),
});
export type DecidePlanItemDecisionInput = z.infer<typeof decidePlanItemDecisionSchema>;

/** `GET /plan-item-decisions` query. */
export const listPlanItemDecisionsQuerySchema = z.object({
  plan_position_id: z.uuid().optional(),
  status: z.enum(['proposed', 'approved', 'rejected']).optional(),
});
export type ListPlanItemDecisionsQuery = z.infer<typeof listPlanItemDecisionsQuerySchema>;
