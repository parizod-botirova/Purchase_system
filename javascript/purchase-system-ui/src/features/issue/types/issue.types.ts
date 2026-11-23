export type IssueStatus = 'new' | 'in_progress' | 'answered' | 'closed'
export type IssueType = 'price' | 'document' | 'deadline' | 'other'
export type IssueMessageKind = 'problem' | 'solution' | 'feedback' | 'comment'

export interface IssueStats {
  total: number
  open: number
  overdue: number
  closed: number
}

export type IssueSort = 'number' | 'created_at' | 'response_due_on' | 'status'

export interface IssueListItem {
  id: string
  number: string
  type: IssueType
  status: IssueStatus
  purchase_id: string
  purchase_number?: string | null
  stage_no?: number | null
  raised_by_number?: string | null
  raised_by_name?: string | null
  picked_by_number?: string | null
  picked_by_name?: string | null
  response_due_on?: string | null
  created_at: string
}

export interface IssueMessage {
  id: string
  kind: IssueMessageKind
  body: string
  author_number?: string | null
  author_name?: string | null
  created_at: string
}

export interface IssueDetail extends IssueListItem {
  messages: IssueMessage[]
}
