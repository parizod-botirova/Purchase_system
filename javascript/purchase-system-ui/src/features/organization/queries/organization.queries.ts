import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  organizationApi,
  type CalendarDayBody,
  type DepartmentBody,
  type DepartmentPatch,
  type OrgUpdateBody,
  type PositionBody,
  type PositionPatch,
  type PositionTypeBody,
} from '../api/organization.api'
import type { DeptSort } from '../types/organization.types'

const ORG = ['organization'] as const
const DEPTS = ['departments'] as const
const PTYPES = ['position-types'] as const
const CAL = ['calendar'] as const

export function useOrganization() {
  return useQuery({ queryKey: ORG, queryFn: () => organizationApi.get() })
}

export function useUpdateOrganization() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: OrgUpdateBody) => organizationApi.update(b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ORG }),
  })
}

export interface DeptFilter {
  page: number
  limit: number
  search?: string
  active?: string
  sort?: DeptSort
  order?: 'asc' | 'desc'
}

function deptQuery(f: DeptFilter): string {
  const p = new URLSearchParams()
  p.set('page', String(f.page))
  p.set('limit', String(f.limit))
  if (f.search?.trim()) p.set('search', f.search.trim())
  if (f.active) p.set('active', f.active)
  if (f.sort) p.set('sort', f.sort)
  if (f.order) p.set('order', f.order)
  return `?${p.toString()}`
}

export function useDepartments(f: DeptFilter) {
  return useQuery({
    queryKey: [...DEPTS, f],
    queryFn: () => organizationApi.departments(deptQuery(f)),
    placeholderData: keepPreviousData,
  })
}

export function useDepartmentStats() {
  return useQuery({
    queryKey: [...DEPTS, 'stats'],
    queryFn: async () => (await organizationApi.departmentStats()).data,
  })
}

export function useDepartment(slug: string | null) {
  return useQuery({
    queryKey: [...DEPTS, 'card', slug],
    queryFn: () => organizationApi.department(slug as string),
    enabled: Boolean(slug),
  })
}

export function useCreateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: DepartmentBody) => organizationApi.createDepartment(b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: DEPTS }),
  })
}

export function useUpdateDepartment(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: DepartmentPatch) => organizationApi.updateDepartment(id, b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: DEPTS }),
  })
}

export function usePositionTypes() {
  return useQuery({ queryKey: PTYPES, queryFn: () => organizationApi.positionTypes() })
}

export function useCreatePositionType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: PositionTypeBody) => organizationApi.createPositionType(b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: PTYPES }),
  })
}

export function useUpdatePositionType(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: Partial<PositionTypeBody>) =>
      organizationApi.updatePositionType(id, b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: PTYPES }),
  })
}

export function useCreatePosition(deptId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: PositionBody) => organizationApi.createPosition(deptId, b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: DEPTS }),
  })
}

export function useUpdatePosition(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: PositionPatch) => organizationApi.updatePosition(id, b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: DEPTS }),
  })
}

export function useCalendar(year: number) {
  return useQuery({ queryKey: [...CAL, year], queryFn: () => organizationApi.calendar(year) })
}

export function useUpsertCalendarDay() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { date: string; body: CalendarDayBody }) =>
      organizationApi.upsertCalendarDay(v.date, v.body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: CAL }),
  })
}

export function useDeleteCalendarDay() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (date: string) => organizationApi.deleteCalendarDay(date),
    onSuccess: () => void qc.invalidateQueries({ queryKey: CAL }),
  })
}
