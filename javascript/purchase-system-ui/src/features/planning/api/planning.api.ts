import type { Department } from '@/features/organization/types/organization.types'
import { api } from '@/shared/libs/api'
import type {
  PlanDecisionKind,
  PlanItemDecision,
  PlanPosition,
  PlanStats,
  PlanYear,
  Unit,
} from '../types/planning.types'

export interface QuarterItemBody {
  quarter: number
  planned_amount_minor: number
}

export interface PlanPositionBody {
  plan_year_id: string
  department_id: string
  name_uz: string
  name_ru?: string | null
  name_en?: string | null
  quantity?: string | null
  estimated_amount_minor: number
  items: QuarterItemBody[]
}

export interface PlanPositionPatch {
  name_uz?: string
  name_ru?: string | null
  name_en?: string | null
  quantity?: string
  department_id?: string
  estimated_amount_minor?: number
  items?: QuarterItemBody[]
}

export interface ProposeDecisionBody {
  kind: PlanDecisionKind
  target_quarter?: number
  comment: string
}

export const planningApi = {
  units: () => api.get<Unit[]>('/units'),
  departments: () => api.get<Department[]>('/departments?limit=100&active=true'),

  planYears: () => api.get<PlanYear[]>('/plan-years'),
  createPlanYear: (year: number) => api.post<PlanYear>('/plan-years', { year }),
  approvePlanYear: (id: string) => api.post<PlanYear>(`/plan-years/${id}/approve`),
  closePlanYear: (id: string) => api.post<PlanYear>(`/plan-years/${id}/close`),

  planPositions: (query: string) => api.get<PlanPosition[]>(`/plan-positions${query}`),
  planPositionStats: (query: string) => api.get<PlanStats>(`/plan-positions/stats${query}`),
  planPosition: (id: string) => api.get<PlanPosition>(`/plan-positions/${id}`),
  createPlanPosition: (body: PlanPositionBody) => api.post<PlanPosition>('/plan-positions', body),
  updatePlanPosition: (id: string, body: PlanPositionPatch) =>
    api.patch<PlanPosition>(`/plan-positions/${id}`, body),
  cancelPlanPosition: (id: string, reason: string) =>
    api.post<PlanPosition>(`/plan-positions/${id}/cancel`, { reason }),
  approvePlanPosition: (id: string) => api.post<PlanPosition>(`/plan-positions/${id}/approve`),

  proposeDecision: (planItemId: string, body: ProposeDecisionBody) =>
    api.post<PlanItemDecision>(`/plan-items/${planItemId}/decisions`, body),
  approveDecision: (id: string, comment?: string) =>
    api.post<PlanItemDecision>(`/plan-item-decisions/${id}/approve`, comment ? { comment } : {}),
  rejectDecision: (id: string, comment: string) =>
    api.post<PlanItemDecision>(`/plan-item-decisions/${id}/reject`, { comment }),
}
