/** snake_case mirrors of the FEAT-01 API responses. */

export interface TokenPair {
  access_token: string
  refresh_token: string
  expires_in: number
  must_change_password: boolean
}

export interface UserRef {
  id: string
  number: string
  status: 'active' | 'inactive'
  created_at: string
}

export interface Profile {
  last_name: string
  first_name: string
  middle_name: string | null
  phone: string | null
  email: string | null
}

export interface RoleRef {
  id: string
  code: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
}

export interface MeResponse {
  user: UserRef
  profile: Profile | null
  roles: RoleRef[]
  permissions: string[]
  settings: { locale: string }
  position: { id: string; name_uz: string; department: string } | null
  must_change_password: boolean
}

/** `PATCH /auth/me` body — the fields a user may edit on their own profile. */
export interface UpdateMeBody {
  last_name: string
  first_name: string
  middle_name: string | null
  phone: string | null
  email: string | null
}

/** The user's E-IMZO signature metadata (`GET`/`PUT /auth/signature`). */
export interface Signature {
  serial_number: string
  full_name: string
  tin: string
  pinfl: string
  valid_from: string
  valid_to: string
}

export type SignatureStatus = 'none' | 'valid' | 'expired'

export interface SignatureState {
  signature: Signature | null
  status: SignatureStatus
}

/** One active session from `GET /auth/sessions`. */
export interface SessionItem {
  id: string
  ip: string | null
  user_agent: string | null
  created_at: string
  last_used_at: string | null
  current: boolean
}

/** --- Admin (users / roles / delegations) --- */

export interface UserListItem {
  id: string
  number: string
  status: 'active' | 'inactive'
  created_at: string
  profile: { last_name: string; first_name: string } | null
  roles: RoleRef[]
}

export interface UserStats {
  total: number
  active: number
  inactive: number
}

export interface UserCard {
  id: string
  number: string
  status: 'active' | 'inactive'
  version: number
  created_at: string
  position: unknown
  profile: Profile | null
  roles: RoleRef[]
  settings: { locale: string }
}

export interface Role {
  id: string
  code: string
  id_prefix: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
  is_system: boolean
  permissions: string[]
}

export interface Permission {
  code: string
  module: string
  name_uz: string
  name_ru: string | null
  name_en: string | null
}

export interface Delegation {
  id: string
  user_id: string
  delegate_id: string
  starts_on: string
  ends_on: string
  reason: string
  revoked_at: string | null
}

export interface Department {
  id: string
  slug: string
  name_uz: string
}

export interface Position {
  id: string
  name_uz: string
  is_head: boolean
  is_active?: boolean
}

export interface DepartmentCard extends Department {
  positions: Position[]
}
