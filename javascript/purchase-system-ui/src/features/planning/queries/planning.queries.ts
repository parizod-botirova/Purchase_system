import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  planningApi,
  type PlanPositionBody,
  type PlanPositionPatch,
  type ProposeDecisionBody,
} from '../api/planning.api'
import type { PlanSort } from '../types/planning.types'

const UNITS = ['units'] as const
const DEPTS_OPT = ['plan-departments'] as const
const YEARS = ['plan-years'] as const
const POSITIONS = ['plan-positions'] as const

export function useUnits() {
  return useQuery({ queryKey: UNITS, queryFn: () => planningApi.units() })
}

export function usePlanDepartments() {
  return useQuery({ queryKey: DEPTS_OPT, queryFn: () => planningApi.departments() })
}

export function usePlanYears() {
  return useQuery({ queryKey: YEARS, queryFn: () => planningApi.planYears() })
}

export function useCreatePlanYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (year: number) => planningApi.createPlanYear(year),
    onSuccess: () => void qc.invalidateQueries({ queryKey: YEARS }),
  })
}

export function useApprovePlanYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => planningApi.approvePlanYear(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: YEARS })
      void qc.invalidateQueries({ queryKey: POSITIONS })
    },
  })
}

export function useClosePlanYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => planningApi.closePlanYear(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: YEARS }),
  })
}

export interface PositionFilter {
  plan_year_id?: string
  department_id?: string
  status?: string
  search?: string
  unplanned?: boolean
  overdue?: boolean
  sort?: PlanSort
  order?: 'asc' | 'desc'
  page: number
  limit: number
}

function positionQuery(f: PositionFilter): string {
  const p = new URLSearchParams()
  p.set('page', String(f.page))
  p.set('limit', String(f.limit))
  if (f.plan_year_id) p.set('plan_year_id', f.plan_year_id)
  if (f.department_id) p.set('department_id', f.department_id)
  if (f.status) p.set('status', f.status)
  if (f.search?.trim()) p.set('search', f.search.trim())
  if (f.unplanned !== undefined) p.set('unplanned', String(f.unplanned))
  if (f.overdue) p.set('overdue', 'true')
  if (f.sort) p.set('sort', f.sort)
  if (f.order) p.set('order', f.order)
  return `?${p.toString()}`
}

export function usePlanPositions(f: PositionFilter, enabled: boolean) {
  return useQuery({
    queryKey: [...POSITIONS, f],
    queryFn: () => planningApi.planPositions(positionQuery(f)),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function usePlanPositionStats(planYearId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...POSITIONS, 'stats', planYearId],
    queryFn: async () =>
      (await planningApi.planPositionStats(planYearId ? `?plan_year_id=${planYearId}` : '')).data,
    enabled,
  })
}

export function usePlanPosition(id: string | null) {
  return useQuery({
    queryKey: [...POSITIONS, 'card', id],
    queryFn: () => planningApi.planPosition(id as string),
    enabled: Boolean(id),
  })
}

export function useCreatePlanPosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: PlanPositionBody) => planningApi.createPlanPosition(b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: POSITIONS }),
  })
}

export function useUpdatePlanPosition(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: PlanPositionPatch) => planningApi.updatePlanPosition(id, b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: POSITIONS }),
  })
}

export function useCancelPlanPosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; reason: string }) =>
      planningApi.cancelPlanPosition(v.id, v.reason),
    onSuccess: () => void qc.invalidateQueries({ queryKey: POSITIONS }),
  })
}

export function useApprovePlanPosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => planningApi.approvePlanPosition(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: POSITIONS }),
  })
}

/** Decisions on overdue items change items, positions, budgets and the dashboard. */
function useInvalidateAfterDecision() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: POSITIONS })
    void qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

export function useProposeDecision() {
  const done = useInvalidateAfterDecision()
  return useMutation({
    mutationFn: (v: { planItemId: string; body: ProposeDecisionBody }) =>
      planningApi.proposeDecision(v.planItemId, v.body),
    onSuccess: done,
  })
}

export function useDecideDecision() {
  const done = useInvalidateAfterDecision()
  return useMutation({
    mutationFn: (v: { id: string; approve: boolean; comment: string }) =>
      v.approve
        ? planningApi.approveDecision(v.id, v.comment || undefined)
        : planningApi.rejectDecision(v.id, v.comment),
    onSuccess: done,
  })
}
