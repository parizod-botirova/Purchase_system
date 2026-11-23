import { z } from 'zod';

/** `GET /reports/department-spend?year=` */
export const yearQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
});
export type YearQuery = z.infer<typeof yearQuerySchema>;

/** `POST /exports/purchases` body — the purchase-list filters to export. */
export const exportPurchasesSchema = z.object({
  stage: z.coerce.number().int().min(1).max(10).nullable().optional(),
  status: z.enum(['active', 'returned', 'stopped', 'completed']).nullable().optional(),
  method: z.enum(['e_shop', 'auction']).nullable().optional(),
  department_id: z.uuid().nullable().optional(),
});
export type ExportPurchasesInput = z.infer<typeof exportPurchasesSchema>;

/** `POST /exports/reports` body — which report + its parameters. */
export const exportReportSchema = z.object({
  report: z.enum(['department_spend']),
  year: z.coerce.number().int().min(2000).max(2100),
});
export type ExportReportInput = z.infer<typeof exportReportSchema>;

/** `GET /exports` query. */
export const listExportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListExportsQuery = z.infer<typeof listExportsQuerySchema>;
