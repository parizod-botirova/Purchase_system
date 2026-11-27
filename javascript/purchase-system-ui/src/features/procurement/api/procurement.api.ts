import { api } from '@/shared/libs/api'
import type {
  PurchaseDetail,
  PurchaseListItem,
  PurchaseMethod,
  PurchaseStats,
  StageDefinition,
} from '../types/procurement.types'

export interface VersionBody {
  version: number
}

export const procurementApi = {
  stageConfig: () =>
    api.get<{
      stages: StageDefinition[]
      checkpoints: unknown[]
      required_documents: unknown[]
      deadlines: unknown[]
    }>('/stage-definitions'),

  list: (query: string) => api.get<PurchaseListItem[]>(`/purchases${query}`),
  stats: () => api.get<PurchaseStats>('/purchases/stats'),
  detail: (number: string) => api.get<PurchaseDetail>(`/purchases/${number}`),

  /** Step 1 opens only with the department's report and specification file ids. */
  start: (
    plan_item_id: string,
    method: PurchaseMethod,
    docs: { report_file_id: string; specification_file_id: string; resolution_file_id?: string },
  ) => api.post<PurchaseDetail>('/purchases', { plan_item_id, method, ...docs }),

  referencePrice: (id: string, version: number, reference_price_minor: number) =>
    api.patch<PurchaseDetail>(`/purchases/${id}/reference-price`, {
      version,
      reference_price_minor,
    }),
  allocation: (
    id: string,
    body: VersionBody & { budget_code: string; max_price_minor: number; financing?: string | null },
  ) => api.patch<PurchaseDetail>(`/purchases/${id}/allocation`, body),
  approve: (id: string, version: number, over_budget_comment?: string | null) =>
    api.post<PurchaseDetail>(`/purchases/${id}/approve`, {
      version,
      over_budget_comment: over_budget_comment ?? null,
    }),
  returnToXt: (id: string, version: number, reason: string) =>
    api.post<PurchaseDetail>(`/purchases/${id}/return`, { version, reason }),

  contractPrice: (id: string, version: number, contract_price_minor: number) =>
    api.patch<PurchaseDetail>(`/purchases/${id}/contract-price`, { version, contract_price_minor }),
  contract: (
    id: string,
    body: VersionBody & {
      resolution_date: string
      payment_term_days: number
      contract_file_id?: string | null
    },
  ) => api.patch<PurchaseDetail>(`/purchases/${id}/contract`, body),

  deliveryDate: (id: string, version: number, delivery_due_date: string) =>
    api.patch<PurchaseDetail>(`/purchases/${id}/delivery-date`, { version, delivery_due_date }),
  goodsStatus: (id: string, body: VersionBody & { compliant: boolean; comment?: string | null }) =>
    api.patch<PurchaseDetail>(`/purchases/${id}/goods-status`, body),
  reportStatus: (
    id: string,
    body: VersionBody & {
      report_status: string
      commission_minor?: number | null
      refund_minor?: number | null
    },
  ) => api.patch<PurchaseDetail>(`/purchases/${id}/report-status`, body),

  exchange: (id: string, version: number, kind: string, amount_minor: number) =>
    api.post<{ id: string }>(`/purchases/${id}/exchange`, { version, kind, amount_minor }),

  mark: (id: string, version: number, code: string) =>
    api.post<PurchaseDetail>(`/purchases/${id}/checkpoints`, { version, code }),
  unmark: (id: string, code: string, version: number, reason: string) =>
    api.del<PurchaseDetail>(`/purchases/${id}/checkpoints/${code}`, { version, reason }),

  complete: (id: string, version: number, comment?: string | null) =>
    api.post<PurchaseDetail>(`/purchases/${id}/complete`, { version, comment: comment ?? null }),
  stop: (id: string, version: number, reason: string) =>
    api.post<PurchaseDetail>(`/purchases/${id}/stop`, { version, reason }),
  repeatTrade: (id: string, version: number, reason: string) =>
    api.post<PurchaseDetail>(`/purchases/${id}/repeat-trade`, { version, reason }),

  comment: (id: string, body: string, stage_no?: number | null) =>
    api.post<unknown>(`/purchases/${id}/comments`, { body, stage_no: stage_no ?? null }),
  document: (id: string, document_kind: string, file_id: string) =>
    api.post<unknown>(`/purchases/${id}/documents`, { document_kind, file_id }),
}
