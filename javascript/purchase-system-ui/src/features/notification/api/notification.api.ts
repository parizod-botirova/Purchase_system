import { api } from '@/shared/libs/api'
import type {
  AppNotification,
  NotificationPreference,
  UnreadCount,
} from '../types/notification.types'

export const notificationApi = {
  list: (query: string) => api.get<AppNotification[]>(`/notifications${query}`),
  unreadCount: () => api.get<UnreadCount>('/notifications/unread-count'),
  markRead: (id: string) => api.patch<unknown>(`/notifications/${id}/read`),
  readAll: () => api.post<{ updated: number }>('/notifications/read-all'),
  preferences: () => api.get<NotificationPreference[]>('/notifications/preferences'),
  updatePreferences: (preferences: NotificationPreference[]) =>
    api.patch<NotificationPreference[]>('/notifications/preferences', { preferences }),
}
