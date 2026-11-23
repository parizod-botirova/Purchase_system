import {
  setAccessToken,
  setOnUnauthorized,
  setRefreshFn,
} from '@/shared/libs/api'
import { authApi } from '../api/auth.api'
import type { TokenPair } from '../types/identity.types'

const ACCESS_KEY = 'ps_access_token'
const REFRESH_KEY = 'ps_refresh_token'

function persist(tokens: TokenPair): void {
  localStorage.setItem(ACCESS_KEY, tokens.access_token)
  localStorage.setItem(REFRESH_KEY, tokens.refresh_token)
  setAccessToken(tokens.access_token)
}

export function clearSession(): void {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  setAccessToken(null)
}

export function hasSession(): boolean {
  return Boolean(localStorage.getItem(ACCESS_KEY))
}

/** Rehydrate the in-memory access token from storage (startup). */
export function loadSession(): boolean {
  const token = localStorage.getItem(ACCESS_KEY)
  if (token) {
    setAccessToken(token)
    return true
  }
  return false
}

export async function signIn(
  userId: string,
  password: string,
): Promise<TokenPair> {
  const { data } = await authApi.signIn({ user_id: userId, password })
  persist(data)
  return data
}

export async function refreshSession(): Promise<boolean> {
  const refresh = localStorage.getItem(REFRESH_KEY)
  if (!refresh) return false
  try {
    const { data } = await authApi.refresh({ refresh_token: refresh })
    persist(data)
    return true
  } catch {
    clearSession()
    return false
  }
}

export async function signOut(): Promise<void> {
  try {
    await authApi.signOut()
  } catch {
    // best-effort; clear locally regardless
  }
  clearSession()
}

/** Wire the API client's silent-refresh + session-expiry hooks. Call once at startup. */
export function initAuth(onExpire: () => void): void {
  loadSession()
  setRefreshFn(refreshSession)
  setOnUnauthorized(() => {
    clearSession()
    onExpire()
  })
}
