import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { issueApi } from '../api/issue.api'
import type { IssueSort } from '../types/issue.types'

export const ISSUES_KEY = ['issues'] as const

export interface IssueFilter {
  status?: string
  type?: string
  mine?: string
  sort?: IssueSort
  order?: 'asc' | 'desc'
  page: number
  limit: number
}

function toQuery(f: IssueFilter): string {
  const p = new URLSearchParams()
  p.set('page', String(f.page))
  p.set('limit', String(f.limit))
  if (f.status) p.set('status', f.status)
  if (f.type) p.set('type', f.type)
  if (f.mine) p.set('mine', f.mine)
  if (f.sort) p.set('sort', f.sort)
  if (f.order) p.set('order', f.order)
  return `?${p.toString()}`
}

export function useIssues(f: IssueFilter) {
  return useQuery({
    queryKey: [...ISSUES_KEY, 'list', f],
    queryFn: () => issueApi.list(toQuery(f)),
    placeholderData: keepPreviousData,
  })
}

export function useIssueStats() {
  return useQuery({
    queryKey: [...ISSUES_KEY, 'stats'],
    queryFn: async () => (await issueApi.stats()).data,
  })
}

export function useIssue(id: string | undefined) {
  return useQuery({
    queryKey: [...ISSUES_KEY, 'detail', id],
    queryFn: () => issueApi.detail(id as string),
    enabled: Boolean(id),
  })
}
