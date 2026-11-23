import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { delegationsApi, type CreateDelegationBody } from '../api/delegations.api'
import { organizationApi } from '../api/organization.api'

const DELEGATIONS_KEY = ['delegations'] as const
const DEPARTMENTS_KEY = ['departments'] as const

export function useDelegations() {
  return useQuery({
    queryKey: DELEGATIONS_KEY,
    queryFn: async () => (await delegationsApi.list()).data,
  })
}

export function useCreateDelegation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateDelegationBody) => delegationsApi.create(body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: DELEGATIONS_KEY }),
  })
}

export function useRevokeDelegation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => delegationsApi.revoke(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: DELEGATIONS_KEY }),
  })
}

export function useDepartments() {
  return useQuery({
    queryKey: DEPARTMENTS_KEY,
    queryFn: async () => (await organizationApi.departments()).data,
    staleTime: 5 * 60_000,
  })
}

export function useDepartmentPositions(slug: string | undefined) {
  return useQuery({
    queryKey: [...DEPARTMENTS_KEY, slug, 'positions'],
    queryFn: async () => (await organizationApi.department(slug!)).data,
    enabled: Boolean(slug),
  })
}
