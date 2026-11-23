import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rolesApi, type CreateRoleBody } from '../api/roles.api'

const ROLES_KEY = ['roles'] as const
const PERMISSIONS_KEY = ['permissions'] as const

export function useRoles() {
  return useQuery({
    queryKey: ROLES_KEY,
    queryFn: async () => (await rolesApi.list()).data,
  })
}

export function usePermissionsCatalog() {
  return useQuery({
    queryKey: PERMISSIONS_KEY,
    queryFn: async () => (await rolesApi.permissions()).data,
    staleTime: 5 * 60_000,
  })
}

export function useCreateRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateRoleBody) => rolesApi.create(body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ROLES_KEY }),
  })
}

export function useUpdateRole(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      name_uz?: string
      name_ru?: string | null
      name_en?: string | null
    }) => rolesApi.update(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ROLES_KEY }),
  })
}

export function useDeleteRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => rolesApi.remove(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ROLES_KEY }),
  })
}

export function useSetRolePermissions(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (codes: string[]) => rolesApi.setPermissions(id, codes),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ROLES_KEY }),
  })
}
