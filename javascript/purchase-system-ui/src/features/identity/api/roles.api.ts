import { api } from '@/shared/libs/api'
import type { Permission, Role } from '../types/identity.types'

export interface CreateRoleBody {
  code: string
  id_prefix: string
  name_uz: string
  name_ru?: string | null
  name_en?: string | null
  copied_from_role_id?: string
}

export const rolesApi = {
  permissions: () => api.get<Permission[]>('/permissions'),
  list: () => api.get<Role[]>('/roles'),
  get: (id: string) => api.get<Role>(`/roles/${id}`),
  create: (body: CreateRoleBody) => api.post<Role>('/roles', body),
  update: (
    id: string,
    body: { name_uz?: string; name_ru?: string | null; name_en?: string | null },
  ) => api.patch<Role>(`/roles/${id}`, body),
  remove: (id: string) => api.del<void>(`/roles/${id}`),
  setPermissions: (id: string, permission_codes: string[]) =>
    api.put<Role>(`/roles/${id}/permissions`, { permission_codes }),
}
