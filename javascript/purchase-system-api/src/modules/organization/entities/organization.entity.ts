/** Row shapes for the organization module tables (raw SQL; snake_case columns). */

export interface OrganizationRow {
  id: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  legal_name: string | null;
  stir: string | null;
  address: string | null;
  updated_at: string;
}

export interface DepartmentRow {
  id: string;
  slug: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  description_uz: string | null;
  description_ru: string | null;
  description_en: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PositionTypeRow {
  id: string;
  code: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  is_active: boolean;
}

export interface PositionRow {
  id: string;
  department_id: string;
  position_type_id: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
  is_head: boolean;
  is_active: boolean;
}

/** A position with its department and type, as shown on a department card. */
export interface PositionWithHolderRow extends PositionRow {
  type_code: string;
  holder_user_id: string | null;
  holder_number: string | null;
}

export type CalendarDayKind = 'holiday' | 'day_off' | 'working_day';

export interface CalendarDayRow {
  day_date: string;
  kind: CalendarDayKind;
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
}
