/** Single typed HTTP client. Adds the `VITE_API_URL` origin + `/api/v1`, attaches the
 * in-memory bearer token, unwraps the `{ success, data, meta }` envelope, and throws a
 * typed `ApiError` on failure. On a 401 it attempts one silent refresh, then retries. */

export interface Meta {
  page: number
  limit: number
  total: number
  total_pages: number
}

export interface ErrorBody {
  code: string
  message: string
  fields?: Record<string, string[]>
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: Record<string, string[]>

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string[]>,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

const ORIGIN =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080'
const BASE = `${ORIGIN}/api/v1`

let accessToken: string | null = null
export function setAccessToken(token: string | null): void {
  accessToken = token
}
export function getAccessToken(): string | null {
  return accessToken
}

type RefreshFn = () => Promise<boolean>
let refreshFn: RefreshFn | null = null
export function setRefreshFn(fn: RefreshFn | null): void {
  refreshFn = fn
}

let onUnauthorized: (() => void) | null = null
export function setOnUnauthorized(fn: (() => void) | null): void {
  onUnauthorized = fn
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
const AUTH_FREE = new Set(['/auth/sign-in', '/auth/refresh'])

async function request<T>(
  method: Method,
  path: string,
  body?: unknown,
  retry = true,
): Promise<{ data: T; meta?: Meta }> {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 401 && retry && refreshFn && !AUTH_FREE.has(path)) {
    const refreshed = await refreshFn()
    if (refreshed) return request<T>(method, path, body, false)
    onUnauthorized?.()
  }

  if (res.status === 204) return { data: undefined as T }

  const json = (await res.json().catch(() => null)) as
    | { success: true; data: T; meta?: Meta }
    | { success: false; error: ErrorBody }
    | null

  if (!res.ok || !json || json.success === false) {
    const err = json && json.success === false ? json.error : undefined
    throw new ApiError(
      res.status,
      err?.code ?? 'UNKNOWN',
      err?.message ?? res.statusText,
      err?.fields,
    )
  }

  return { data: json.data, meta: json.meta }
}

/** Multipart upload: sends `FormData` (no JSON content-type) with the bearer + one silent
 * refresh on 401, and unwraps the envelope — used by the file picker (POST /files). */
async function uploadRequest<T>(
  path: string,
  file: File,
  retry = true,
): Promise<{ data: T }> {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}) },
    body: form,
  })

  if (res.status === 401 && retry && refreshFn) {
    const refreshed = await refreshFn()
    if (refreshed) return uploadRequest<T>(path, file, false)
    onUnauthorized?.()
  }

  const json = (await res.json().catch(() => null)) as
    | { success: true; data: T }
    | { success: false; error: ErrorBody }
    | null

  if (!res.ok || !json || json.success === false) {
    const err = json && json.success === false ? json.error : undefined
    throw new ApiError(
      res.status,
      err?.code ?? 'UNKNOWN',
      err?.message ?? res.statusText,
      err?.fields,
    )
  }

  return { data: json.data }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string, body?: unknown) => request<T>('DELETE', path, body),
  upload: <T>(path: string, file: File) => uploadRequest<T>(path, file),
}
