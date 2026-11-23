import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi } from '../api/auth.api'
import { hasSession } from '../services/auth.service'
import type { Signature, UpdateMeBody } from '../types/identity.types'

export const ME_KEY = ['auth', 'me'] as const

export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => (await authApi.me()).data,
    enabled: hasSession(),
    retry: false,
    staleTime: 60_000,
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      authApi.changePassword(body),
  })
}

export const SESSIONS_KEY = ['auth', 'sessions'] as const

export function useSessions() {
  return useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: async () => (await authApi.sessions()).data,
    enabled: hasSession(),
    staleTime: 15_000,
  })
}

export function useRevokeSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}

export function useRevokeOtherSessions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => authApi.revokeOtherSessions(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}

export const SIGNATURE_KEY = ['auth', 'signature'] as const

export function useSignature() {
  return useQuery({
    queryKey: SIGNATURE_KEY,
    queryFn: async () => (await authApi.signature()).data,
    enabled: hasSession(),
  })
}

export function useSetSignature() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Signature) => authApi.setSignature(body),
    onSuccess: (res) => qc.setQueryData(SIGNATURE_KEY, res.data),
  })
}

export function useDeleteSignature() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => authApi.deleteSignature(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SIGNATURE_KEY }),
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateMeBody) => authApi.updateMe(body),
    onSuccess: (res) => qc.setQueryData(ME_KEY, res.data),
  })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (locale: string) => authApi.updateSettings({ locale }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ME_KEY }),
  })
}
