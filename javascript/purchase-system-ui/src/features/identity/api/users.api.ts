import { api } from '@/shared/libs/api'
import type { UserCard, UserListItem, UserStats } from '../types/identity.types'

export interface CreateUserBody {
  role_id: string
  position_id: string
  last_name: string
  first_name: string
  middle_name?: string | null
  phone?: string | null
  email?: string | null
  locale: string
  temp_password: string
}

export interface UpdateUserBody {
  version: number
  last_name: string
  first_name: string
  middle_name?: string | null
  phone?: string | null
  email?: string | null
}

export const usersApi = {
  list: (query: string) => api.get<UserListItem[]>(`/users${query}`),
  stats: () => api.get<UserStats>('/users/stats'),
  create: (body: CreateUserBody) => api.post<UserCard>('/users', body),
  card: (id: string) => api.get<UserCard>(`/users/${id}`),
  update: (id: string, body: UpdateUserBody) =>
    api.patch<UserCard>(`/users/${id}`, body),
  setStatus: (
    id: string,
    body: { status: 'active' | 'inactive'; reason?: string },
  ) => api.patch<UserCard>(`/users/${id}/status`, body),
  setRoles: (id: string, role_ids: string[]) =>
    api.put<UserCard>(`/users/${id}/roles`, { role_ids }),
  resetPassword: (id: string, temp_password: string) =>
    api.post<void>(`/users/${id}/password-reset`, { temp_password }),
}
