import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  usersApi,
  type CreateUserBody,
  type UpdateUserBody,
} from '../api/users.api'

export type UserSort = 'number' | 'created_at' | 'status'

export interface UsersFilter {
  page: number
  limit: number
  status?: string
  role?: string
  search?: string
  sort?: UserSort
  order?: 'asc' | 'desc'
}

const USERS_KEY = ['users'] as const

function toQuery(f: UsersFilter): string {
  const p = new URLSearchParams()
  p.set('page', String(f.page))
  p.set('limit', String(f.limit))
  if (f.status) p.set('status', f.status)
  if (f.role) p.set('role', f.role)
  if (f.search?.trim()) p.set('search', f.search.trim())
  if (f.sort) p.set('sort', f.sort)
  if (f.order) p.set('order', f.order)
  return `?${p.toString()}`
}

export function useUsers(filter: UsersFilter) {
  return useQuery({
    queryKey: [...USERS_KEY, filter],
    queryFn: () => usersApi.list(toQuery(filter)),
    placeholderData: keepPreviousData,
  })
}

export function useUserStats() {
  return useQuery({
    queryKey: [...USERS_KEY, 'stats'],
    queryFn: async () => (await usersApi.stats()).data,
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateUserBody) => usersApi.create(body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useUpdateUser(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateUserBody) => usersApi.update(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useSetUserStatus(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { status: 'active' | 'inactive'; reason?: string }) =>
      usersApi.setStatus(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useSetUserRoles(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (roleIds: string[]) => usersApi.setRoles(id, roleIds),
    onSuccess: () => void qc.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useResetUserPassword(id: string) {
  return useMutation({
    mutationFn: (tempPassword: string) =>
      usersApi.resetPassword(id, tempPassword),
  })
}
