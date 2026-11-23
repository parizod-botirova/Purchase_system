import { z } from 'zod';

const message = z.string().trim().min(1);
const fileId = z.uuid();

/** `POST /purchases/:purchaseId/issues` body. */
export const raiseIssueSchema = z.object({
  type: z.enum(['price', 'document', 'deadline', 'other']),
  problem: message,
  attachment_file_ids: z.array(fileId).max(10).optional(),
});
export type RaiseIssueInput = z.infer<typeof raiseIssueSchema>;

/** `POST /issues/:id/answer` body. */
export const answerIssueSchema = z.object({
  solution: message,
  attachment_file_ids: z.array(fileId).max(10).optional(),
});
export type AnswerIssueInput = z.infer<typeof answerIssueSchema>;

/** `POST /issues/:id/close` body. `resolved=false` requires a feedback message. */
export const closeIssueSchema = z.object({
  resolved: z.boolean(),
  feedback: z.string().trim().min(1).nullable().optional(),
});
export type CloseIssueInput = z.infer<typeof closeIssueSchema>;

/** `POST /issues/:id/messages` body. */
export const issueMessageSchema = z.object({
  body: message,
  attachment_file_ids: z.array(fileId).max(10).optional(),
});
export type IssueMessageInput = z.infer<typeof issueMessageSchema>;

/** `GET /issues` query. */
export const listIssuesQuerySchema = z.object({
  status: z.enum(['new', 'in_progress', 'answered', 'closed']).optional(),
  type: z.enum(['price', 'document', 'deadline', 'other']).optional(),
  purchase_id: z.uuid().optional(),
  mine: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z.enum(['number', 'created_at', 'response_due_on', 'status']).default('created_at'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListIssuesQuery = z.infer<typeof listIssuesQuerySchema>;
