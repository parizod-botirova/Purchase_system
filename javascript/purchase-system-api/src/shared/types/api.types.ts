/** Wire envelope (AGENTS.md Part D §1, D4/D5). Keys are snake_case. */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface SuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ErrorBody {
  code: string;
  message: string;
  fields?: Record<string, string[]>;
  [extra: string]: unknown;
}

export interface ErrorResponse {
  success: false;
  error: ErrorBody;
}
