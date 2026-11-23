import { z } from 'zod';

/** `GET /audit-logs` query. All filters are optional and combine (AND). */
export const listAuditLogsQuerySchema = z.object({
  entity_type: z.string().trim().min(1).optional(),
  entity_id: z.uuid().optional(),
  event: z.string().trim().min(1).optional(),
  actor_id: z.uuid().optional(),
  actor_number: z.string().trim().min(1).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  sort: z.enum(['created_at', 'aggregate']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
