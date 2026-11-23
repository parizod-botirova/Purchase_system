import type { PaginationMeta, SuccessResponse } from '../types/api.types.js';

export function ok<T>(data: T): SuccessResponse<T> {
  return { success: true, data };
}

export function paginated<T>(
  items: T[],
  page: number,
  limit: number,
  total: number,
): SuccessResponse<T[]> {
  const meta: PaginationMeta = {
    page,
    limit,
    total,
    total_pages: limit > 0 ? Math.ceil(total / limit) : 0,
  };
  return { success: true, data: items, meta };
}
