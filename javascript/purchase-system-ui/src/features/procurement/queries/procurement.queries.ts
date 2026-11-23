import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Department } from '@/features/organization/types/organization.types'
import { api } from '@/shared/libs/api'
import { procurementApi } from '../api/procurement.api'
import type { PurchaseSort } from '../types/procurement.types'

export const PURCHASES_KEY = ['purchases'] as const

export interface PurchaseFilter {
  stage?: string
  status?: string
  method?: string
  department_id?: string
  search?: string
  overdue?: string
  sort?: PurchaseSort
  order?: 'asc' | 'desc'
  page: number
  limit: number
}

function toQuery(f: PurchaseFilter): string {
  const p = new URLSearchParams()
  p.set('page', String(f.page))
  p.set('limit', String(f.limit))
  if (f.stage) p.set('stage', f.stage)
  if (f.status) p.set('status', f.status)
  if (f.method) p.set('method', f.method)
  if (f.department_id) p.set('department_id', f.department_id)
  if (f.search?.trim()) p.set('search', f.search.trim())
  if (f.overdue) p.set('overdue', f.overdue)
  if (f.sort) p.set('sort', f.sort)
  if (f.order) p.set('order', f.order)
  return `?${p.toString()}`
}

export function usePurchases(f: PurchaseFilter) {
  return useQuery({
    queryKey: [...PURCHASES_KEY, 'list', f],
    queryFn: () => procurementApi.list(toQuery(f)),
    placeholderData: keepPreviousData,
  })
}

export function usePurchaseStats() {
  return useQuery({
    queryKey: [...PURCHASES_KEY, 'stats'],
    queryFn: async () => (await procurementApi.stats()).data,
  })
}

export function usePurchase(number: string | undefined) {
  return useQuery({
    queryKey: [...PURCHASES_KEY, 'detail', number],
    queryFn: () => procurementApi.detail(number as string),
    enabled: Boolean(number),
  })
}

export function usePurchaseDepartments() {
  return useQuery({
    queryKey: ['purchase-departments'],
    queryFn: () => api.get<Department[]>('/departments?limit=100&active=true'),
  })
}

export function useStageConfig() {
  return useQuery({ queryKey: ['stage-config'], queryFn: () => procurementApi.stageConfig() })
}
