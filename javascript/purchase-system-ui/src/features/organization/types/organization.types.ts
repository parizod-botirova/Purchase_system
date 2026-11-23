/** snake_case mirrors of the FEAT-02 API responses. */

export interface Organization {
  id: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
  legal_name: string | null
  stir: string
  address: string | null
}

export interface DeptStats {
  total: number
  active: number
  inactive: number
}

export type DeptSort = 'name_uz' | 'slug' | 'created_at'

export interface Department {
  id: string
  slug: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
  description: string | null
  is_active: boolean
}

export interface PositionType {
  id: string
  code: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
}

export interface PositionHolder {
  id: string
  number: string
  last_name: string
  first_name: string
}

export interface Position {
  id: string
  department_id: string
  position_type_id: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
  is_head: boolean
  is_active: boolean
  holders?: PositionHolder[]
}

export interface DepartmentCard extends Department {
  positions: Position[]
}

export type CalendarKind = 'holiday' | 'day_off' | 'working_day'

export interface CalendarDay {
  day_date: string
  kind: CalendarKind
  name_uz: string | null
  name_ru: string | null
  name_en: string | null
}
