import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { budgetApi } from '../api/budget.api'

const YEARS = ['budget-plan-years'] as const
const BUDGETS = ['budgets'] as const

export function useBudgetYears() {
  return useQuery({ queryKey: YEARS, queryFn: () => budgetApi.planYears() })
}

export function useBudgets(year: number | null) {
  return useQuery({
    queryKey: [...BUDGETS, year],
    queryFn: () => budgetApi.list(year as number),
    enabled: year != null,
    placeholderData: keepPreviousData,
  })
}

export function useBudgetDetail(departmentId: string | null, year: number | null) {
  return useQuery({
    queryKey: [...BUDGETS, 'detail', departmentId, year],
    queryFn: () => budgetApi.detail(departmentId as string, year as number),
    enabled: Boolean(departmentId) && year != null,
  })
}

export function useSetCap() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { departmentId: string; year: number; cap: number | null }) =>
      budgetApi.setCap(v.departmentId, v.year, v.cap),
    onSuccess: () => void qc.invalidateQueries({ queryKey: BUDGETS }),
  })
}

export function useSetCode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { departmentId: string; year: number; code: string | null }) =>
      budgetApi.setCode(v.departmentId, v.year, v.code),
    onSuccess: () => void qc.invalidateQueries({ queryKey: BUDGETS }),
  })
}
