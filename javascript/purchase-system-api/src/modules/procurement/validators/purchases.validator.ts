import { z } from 'zod';

const version = z.coerce.number().int().min(1);
const amount = z.coerce.number().int().min(0);
const isoDate = z.iso.date();

/** Step 1 (Tashabbus) opens only with the department's report and specification attached
 * (decision 2026-11-25); both are uploaded first via `POST /files`. */
export const createPurchaseSchema = z.object({
  plan_item_id: z.uuid(),
  method: z.enum(['e_shop', 'auction']),
  report_file_id: z.uuid().optional(),
  specification_file_id: z.uuid().optional(),
  /** Optional: the General Director's resolution for an unplanned (RT-…) item (Part B §1a). */
  resolution_file_id: z.uuid().optional(),
});
export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;

export const listPurchasesQuerySchema = z.object({
  stage: z.coerce.number().int().min(1).max(10).optional(),
  status: z.enum(['active', 'returned', 'stopped', 'completed']).optional(),
  method: z.enum(['e_shop', 'auction']).optional(),
  department_id: z.uuid().optional(),
  search: z.string().trim().min(1).optional(),
  overdue: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  sort: z.enum(['number', 'overall_due_on', 'created_at', 'status']).default('created_at'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListPurchasesQuery = z.infer<typeof listPurchasesQuerySchema>;

export const referencePriceSchema = z.object({
  version,
  reference_price_minor: amount,
});
export type ReferencePriceInput = z.infer<typeof referencePriceSchema>;

export const allocationSchema = z.object({
  version,
  budget_code: z.string().trim().min(1),
  max_price_minor: amount,
  financing: z.string().trim().min(1).nullable().optional(),
});
export type AllocationInput = z.infer<typeof allocationSchema>;

export const approveSchema = z.object({
  version,
  over_budget_comment: z.string().trim().min(1).nullable().optional(),
});
export type ApproveInput = z.infer<typeof approveSchema>;

export const reasonSchema = z.object({
  version,
  reason: z.string().trim().min(1),
});
export type ReasonInput = z.infer<typeof reasonSchema>;

export const contractPriceSchema = z.object({
  version,
  contract_price_minor: amount,
});
export type ContractPriceInput = z.infer<typeof contractPriceSchema>;

export const contractSchema = z.object({
  version,
  resolution_date: isoDate,
  payment_term_days: z.coerce.number().int().min(0),
  contract_file_id: z.uuid().nullable().optional(),
});
export type ContractInput = z.infer<typeof contractSchema>;

export const deliveryDateSchema = z.object({
  version,
  delivery_due_date: isoDate,
});
export type DeliveryDateInput = z.infer<typeof deliveryDateSchema>;

export const goodsStatusSchema = z.object({
  version,
  compliant: z.boolean(),
  comment: z.string().trim().min(1).nullable().optional(),
});
export type GoodsStatusInput = z.infer<typeof goodsStatusSchema>;

export const reportStatusSchema = z.object({
  version,
  report_status: z.enum(['fully_closed', 'has_defects', 'not_closed']),
  commission_minor: amount.nullable().optional(),
  refund_minor: amount.nullable().optional(),
});
export type ReportStatusInput = z.infer<typeof reportStatusSchema>;

export const exchangeSchema = z.object({
  version,
  kind: z.enum(['deposit', 'payment', 'commission', 'refund']),
  amount_minor: amount,
});
export type ExchangeInput = z.infer<typeof exchangeSchema>;

export const markCheckpointSchema = z.object({
  version,
  code: z.string().trim().min(1),
});
export type MarkCheckpointInput = z.infer<typeof markCheckpointSchema>;

export const completeSchema = z.object({
  version,
  comment: z.string().trim().min(1).nullable().optional(),
});
export type CompleteInput = z.infer<typeof completeSchema>;

export const commentSchema = z.object({
  body: z.string().trim().min(1),
  stage_no: z.coerce.number().int().min(1).max(10).nullable().optional(),
});
export type CommentInput = z.infer<typeof commentSchema>;

export const documentSchema = z.object({
  document_kind: z.string().trim().min(1),
  file_id: z.uuid(),
});
export type DocumentInput = z.infer<typeof documentSchema>;

export const stageDeadlineSchema = z.object({
  norm_days: z.coerce.number().int().min(0),
});
export type StageDeadlineInput = z.infer<typeof stageDeadlineSchema>;
