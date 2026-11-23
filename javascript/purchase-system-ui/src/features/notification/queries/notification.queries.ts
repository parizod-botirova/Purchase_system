import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { notificationApi } from '../api/notification.api'
import type { NotificationPreference } from '../types/notification.types'

export const NOTIF_KEY = ['notifications'] as const
export const NOTIF_PREFS_KEY = ['notifications', 'preferences'] as const
/** Single source for the poll cadence (spec: default 60s). */
export const NOTIF_POLL_MS = 60_000

export interface NotifFilter {
  page: number
  limit: number
  unread?: boolean
}

function toQuery(f: NotifFilter): string {
  const p = new URLSearchParams()
  p.set('page', String(f.page))
  p.set('limit', String(f.limit))
  if (f.unread) p.set('unread', 'true')
  return `?${p.toString()}`
}

export function useUnreadCount() {
  return useQuery({
    queryKey: [...NOTIF_KEY, 'unread-count'],
    queryFn: () => notificationApi.unreadCount(),
    refetchInterval: NOTIF_POLL_MS,
    refetchOnWindowFocus: true,
  })
}

export function useNotifications(filter: NotifFilter) {
  return useQuery({
    queryKey: [...NOTIF_KEY, 'list', filter],
    queryFn: () => notificationApi.list(toQuery(filter)),
    placeholderData: keepPreviousData,
  })
}

export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: NOTIF_KEY }),
  })
}

export function useNotificationPreferences() {
  return useQuery({ queryKey: NOTIF_PREFS_KEY, queryFn: () => notificationApi.preferences() })
}

export function useUpdateNotificationPreferences() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (preferences: NotificationPreference[]) =>
      notificationApi.updatePreferences(preferences),
    onSuccess: (res) => qc.setQueryData(NOTIF_PREFS_KEY, res),
  })
}

export function useReadAll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => notificationApi.readAll(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: NOTIF_KEY }),
  })
}
