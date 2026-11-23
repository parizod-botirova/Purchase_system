import { api } from '@/shared/libs/api'
import type {
  CalendarDay,
  Department,
  DepartmentCard,
  DeptStats,
  Organization,
  Position,
  PositionType,
} from '../types/organization.types'

export interface OrgUpdateBody {
  name_uz: string
  name_ru?: string | null
  name_en?: string | null
  legal_name?: string | null
  stir: string
  address?: string | null
}

export interface DepartmentBody {
  name_uz: string
  name_ru?: string | null
  name_en?: string | null
  description?: string | null
}

export interface DepartmentPatch extends Partial<DepartmentBody> {
  is_active?: boolean
}

export interface PositionTypeBody {
  code: string
  name_uz: string
  name_ru?: string | null
  name_en?: string | null
}

export interface PositionBody {
  position_type_id: string
  name_uz: string
  name_ru?: string | null
  name_en?: string | null
  is_head: boolean
}

export interface PositionPatch {
  name_uz?: string
  name_ru?: string | null
  name_en?: string | null
  is_active?: boolean
}

export interface CalendarDayBody {
  kind: 'holiday' | 'day_off' | 'working_day'
  name_uz?: string | null
  name_ru?: string | null
  name_en?: string | null
}

export const organizationApi = {
  get: () => api.get<Organization>('/organization'),
  update: (body: OrgUpdateBody) => api.patch<Organization>('/organization', body),

  departments: (query: string) => api.get<Department[]>(`/departments${query}`),
  departmentStats: () => api.get<DeptStats>('/departments/stats'),
  department: (slug: string) => api.get<DepartmentCard>(`/departments/${slug}`),
  createDepartment: (body: DepartmentBody) =>
    api.post<Department>('/departments', body),
  updateDepartment: (id: string, body: DepartmentPatch) =>
    api.patch<Department>(`/departments/${id}`, body),

  positionTypes: () => api.get<PositionType[]>('/position-types'),
  createPositionType: (body: PositionTypeBody) =>
    api.post<PositionType>('/position-types', body),
  updatePositionType: (id: string, body: Partial<PositionTypeBody>) =>
    api.patch<PositionType>(`/position-types/${id}`, body),

  createPosition: (deptId: string, body: PositionBody) =>
    api.post<Position>(`/departments/${deptId}/positions`, body),
  updatePosition: (id: string, body: PositionPatch) =>
    api.patch<Position>(`/positions/${id}`, body),

  calendar: (year: number) => api.get<CalendarDay[]>(`/calendar?year=${year}`),
  upsertCalendarDay: (date: string, body: CalendarDayBody) =>
    api.put<CalendarDay>(`/calendar/days/${date}`, body),
  deleteCalendarDay: (date: string) => api.del<void>(`/calendar/days/${date}`),
}
