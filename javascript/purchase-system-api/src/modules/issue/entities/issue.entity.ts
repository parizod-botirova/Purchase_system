export type IssueType = 'price' | 'document' | 'deadline' | 'other';
export type IssueStatus = 'new' | 'in_progress' | 'answered' | 'closed';
export type IssueMessageKind = 'problem' | 'solution' | 'feedback' | 'comment';

export interface IssueRow {
  id: string;
  number: string;
  purchase_id: string;
  stage_no: number;
  trade_attempt: number;
  type: IssueType;
  status: IssueStatus;
  raised_by: string | null;
  raised_at: Date;
  response_due_on: string;
  picked_by: string | null;
  picked_at: Date | null;
  answered_at: Date | null;
  closed_at: Date | null;
  resolved: boolean | null;
  created_at: Date;
  /** Joined from purchases in the list query (not populated by single-row fetches). */
  purchase_number?: string | null;
}

export interface IssueMessageRow {
  id: string;
  issue_id: string;
  kind: IssueMessageKind;
  body: string;
  resolved: boolean | null;
  author_id: string | null;
  created_at: Date;
}

export interface IssueAttachmentRow {
  id: string;
  issue_id: string;
  message_id: string | null;
  file_id: string;
  created_at: Date;
}

export interface DeadlinePauseRow {
  id: string;
  purchase_id: string;
  issue_id: string;
  stage_no: number;
  paused_from: Date;
  resumed_at: Date | null;
  working_days: number | null;
}
