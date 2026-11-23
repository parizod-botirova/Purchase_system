import { api } from '@/shared/libs/api'
import type {
  MeResponse,
  SessionItem,
  Signature,
  SignatureState,
  TokenPair,
  UpdateMeBody,
} from '../types/identity.types'

export const authApi = {
  signIn: (body: { user_id: string; password: string }) =>
    api.post<TokenPair>('/auth/sign-in', body),
  refresh: (body: { refresh_token: string }) =>
    api.post<TokenPair>('/auth/refresh', body),
  signOut: () => api.post<void>('/auth/sign-out'),
  changePassword: (body: { current_password: string; new_password: string }) =>
    api.post<void>('/auth/change-password', body),
  me: () => api.get<MeResponse>('/auth/me'),
  updateMe: (body: UpdateMeBody) => api.patch<MeResponse>('/auth/me', body),
  updateSettings: (body: { locale: string }) =>
    api.patch<{ locale: string }>('/auth/me/settings', body),
  sessions: () => api.get<SessionItem[]>('/auth/sessions'),
  revokeSession: (id: string) => api.del<void>(`/auth/sessions/${id}`),
  revokeOtherSessions: () => api.del<void>('/auth/sessions'),
  signature: () => api.get<SignatureState>('/auth/signature'),
  setSignature: (body: Signature) => api.put<SignatureState>('/auth/signature', body),
  deleteSignature: () => api.del<void>('/auth/signature'),
}
