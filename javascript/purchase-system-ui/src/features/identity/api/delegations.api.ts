import { api } from '@/shared/libs/api'
import type { Delegation } from '../types/identity.types'

export interface CreateDelegationBody {
  user_id: string
  delegate_id: string
  starts_on: string
  ends_on: string
  reason: string
}

export const delegationsApi = {
  list: (query = '') => api.get<Delegation[]>(`/delegations${query}`),
  create: (body: CreateDelegationBody) =>
    api.post<Delegation>('/delegations', body),
  revoke: (id: string) => api.post<void>(`/delegations/${id}/revoke`),
}
