/** GET /api/memories/:id/replies pagination (bounded egress). */

import { formatCount } from '../format-count.ts'

export const MEMORY_REPLIES_PAGE_SIZE = 20

export function parseMemoryRepliesLimit(raw: string | null): number {
  const n = Number.parseInt(raw ?? '', 10)
  if (!Number.isFinite(n)) return MEMORY_REPLIES_PAGE_SIZE
  return Math.min(Math.max(n, 1), MEMORY_REPLIES_PAGE_SIZE)
}

export function parseMemoryRepliesCursor(raw: string | null): string | null {
  const c = raw?.trim()
  return c || null
}

export function sliceMemoryRepliesPage<T extends { created_at: string }>(
  rows: T[],
  limit: number,
): { page: T[]; hasMore: boolean; nextCursor: string | null } {
  const hasMore = rows.length > limit
  const page = rows.slice(0, limit)
  const nextCursor =
    hasMore && page.length > 0 ? (page[page.length - 1].created_at as string) : null
  return { page, hasMore, nextCursor }
}

export function formatMemoryCommentsLabel(total: number): string {
  if (total <= 0) return '0 comments'
  if (total === 1) return '1 comment'
  return `${formatCount(total)} comments`
}