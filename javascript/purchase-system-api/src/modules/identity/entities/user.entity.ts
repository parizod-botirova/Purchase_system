/** Row shapes for the users table group (raw SQL; snake_case columns). */

export type UserStatus = 'active' | 'inactive';
export type Locale = 'uz' | 'ru' | 'en';

export interface UserRow {
  id: string;
  number: string;
  status: UserStatus;
  position_id: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

/** A row in the admin user list (users + profile). */
export interface UserListRow {
  id: string;
  number: string;
  status: UserStatus;
  created_at: Date | string;
  profile: {
    last_name: string;
    first_name: string;
    middle_name: string | null;
  } | null;
  roles: {
    id: string;
    code: string;
    name_uz: string;
    name_ru: string | null;
    name_en: string | null;
  }[];
}

export interface UserSecurityRow {
  user_id: string;
  password_hash: string;
  must_change_password: boolean;
  temp_password_expires_at: string | null;
  password_changed_at: string | null;
  failed_sign_in_count: number;
  locked_until: string | null;
  last_sign_in_at: string | null;
}

export interface UserProfileRow {
  user_id: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  phone: string | null;
  email: string | null;
}

export interface UserSettingsRow {
  user_id: string;
  locale: Locale;
}

/** Role as shown on a user card or in /auth/me. */
export interface RoleSummary {
  code: string;
  id_prefix: string;
  name_uz: string;
  name_ru: string | null;
  name_en: string | null;
}

/** Sign-in lookup: the user plus the security fields needed to authenticate. */
export interface AuthRecord {
  id: string;
  number: string;
  status: UserStatus;
  password_hash: string;
  must_change_password: boolean;
  temp_password_expires_at: string | null;
  failed_sign_in_count: number;
  locked_until: string | null;
}
