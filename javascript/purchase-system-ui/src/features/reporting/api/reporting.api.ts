import { api } from '@/shared/libs/api'
import type {
  Dashboard,
  DepartmentSpend,
  ExportResult,
  PurchasesByStage,
  ReportExport,
} from '../types/reporting.types'

export interface ReportYear {
  id: string
  year: number
  status: string
}

export const reportingApi = {
  dashboard: () => api.get<Dashboard>('/dashboard'),
  planYears: () => api.get<ReportYear[]>('/plan-years'),
  departmentSpend: (year: number) =>
    api.get<DepartmentSpend[]>(`/reports/department-spend?year=${year}`),
  purchasesByStage: () => api.get<PurchasesByStage[]>('/reports/purchases-by-stage'),
  exportPurchases: () => api.post<ExportResult>('/exports/purchases', {}),
  exportReport: (year: number) =>
    api.post<ExportResult>('/exports/reports', { report: 'department_spend', year }),
  exports: () => api.get<ReportExport[]>('/exports'),
}
