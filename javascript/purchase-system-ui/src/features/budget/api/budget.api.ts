import { api } from '@/shared/libs/api'
import type { DepartmentBudget, DepartmentBudgetDetail } from '../types/budget.types'

export interface BudgetYear {
  id: string
  year: number
  status: string
}

export const budgetApi = {
  planYears: () => api.get<BudgetYear[]>('/plan-years'),
  list: (year: number) => api.get<DepartmentBudget[]>(`/budgets?year=${year}`),
  detail: (departmentId: string, year: number) =>
    api.get<DepartmentBudgetDetail>(`/budgets/${departmentId}?year=${year}`),
  setCap: (departmentId: string, year: number, capAmountMinor: number | null) =>
    api.put<DepartmentBudgetDetail>(`/budgets/${departmentId}/cap`, {
      year,
      cap_amount_minor: capAmountMinor,
    }),
  setCode: (departmentId: string, year: number, budgetCode: string | null) =>
    api.put<DepartmentBudgetDetail>(`/budgets/${departmentId}/code`, {
      year,
      budget_code: budgetCode,
    }),
}
