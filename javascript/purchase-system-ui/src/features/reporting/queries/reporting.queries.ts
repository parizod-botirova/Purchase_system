import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { procurementApi } from '@/features/procurement/api/procurement.api'
import { reportingApi } from '../api/reporting.api'

const DASHBOARD = ['dashboard'] as const
const ACTIVE_PURCHASES = ['dashboard', 'active-purchases'] as const
const REPORT_YEARS = ['report-plan-years'] as const
const DEPT_SPEND = ['department-spend'] as const
const BY_STAGE = ['purchases-by-stage'] as const
const EXPORTS = ['exports'] as const

export function useDashboard(enabled: boolean) {
  return useQuery({ queryKey: DASHBOARD, queryFn: () => reportingApi.dashboard(), enabled })
}

/** Active purchases for the dashboard preview table (sorted + sliced client-side). */
export function useActivePurchases(enabled: boolean) {
  return useQuery({
    queryKey: ACTIVE_PURCHASES,
    queryFn: () => procurementApi.list('?status=active&limit=50'),
    enabled,
  })
}

export function useReportYears() {
  return useQuery({ queryKey: REPORT_YEARS, queryFn: () => reportingApi.planYears() })
}

export function useDepartmentSpend(year: number | null) {
  return useQuery({
    queryKey: [...DEPT_SPEND, year],
    queryFn: () => reportingApi.departmentSpend(year as number),
    enabled: year != null,
    placeholderData: keepPreviousData,
  })
}

export function usePurchasesByStage() {
  return useQuery({ queryKey: BY_STAGE, queryFn: () => reportingApi.purchasesByStage() })
}

export function useExports() {
  return useQuery({ queryKey: EXPORTS, queryFn: () => reportingApi.exports() })
}

export function useExportPurchases() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => reportingApi.exportPurchases(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: EXPORTS }),
  })
}

export function useExportReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (year: number) => reportingApi.exportReport(year),
    onSuccess: () => void qc.invalidateQueries({ queryKey: EXPORTS }),
  })
}
