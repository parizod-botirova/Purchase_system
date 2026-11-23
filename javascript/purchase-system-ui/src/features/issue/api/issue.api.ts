import { api } from '@/shared/libs/api'
import type { IssueDetail, IssueListItem, IssueStats, IssueType } from '../types/issue.types'

export const issueApi = {
  list: (query: string) => api.get<IssueListItem[]>(`/issues${query}`),
  stats: () => api.get<IssueStats>('/issues/stats'),
  detail: (id: string) => api.get<IssueDetail>(`/issues/${id}`),
  raise: (purchaseId: string, type: IssueType, problem: string) =>
    api.post<IssueDetail>(`/purchases/${purchaseId}/issues`, { type, problem }),
  pick: (id: string) => api.post<IssueDetail>(`/issues/${id}/pick`, {}),
  answer: (id: string, solution: string) =>
    api.post<IssueDetail>(`/issues/${id}/answer`, { solution }),
  close: (id: string, resolved: boolean, feedback?: string | null) =>
    api.post<IssueDetail>(`/issues/${id}/close`, { resolved, feedback: feedback ?? null }),
  message: (id: string, body: string) =>
    api.post<unknown>(`/issues/${id}/messages`, { body }),
}
