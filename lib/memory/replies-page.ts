/** GET /api/memories/:id/replies pagination (bounded egress). */

import { formatCount } from '../format-count.ts'

export const MEMORY_REPLIES_PAGE_SIZE = 20

const CURSOR_SEP = '|'

export type MemoryRepliesCursor = { createdAt: string; id: string }

export function parseMemoryRepliesLimit(raw: string | null): number {
  const n = Number.parseInt(raw ?? '', 10)
  if (!Number.isFinite(n)) return MEMORY_REPLIES_PAGE_SIZE
  return Math.min(Math.max(n, 1), MEMORY_REPLIES_PAGE_SIZE)
}

export function parseMemoryRepliesCursor(raw: string | null): MemoryRepliesCursor | null {
  const c = raw?.trim()
  if (!c) return null
  const i = c.lastIndexOf(CURSOR_SEP)
  if (i < 0) return { createdAt: c, id: '' }
  return { createdAt: c.slice(0, i), id: c.slice(i + 1) }
}

export function encodeMemoryRepliesCursor(row: { created_at: string; id: string }): string {
  return `${row.created_at}${CURSOR_SEP}${row.id}`
}

export function sliceMemoryRepliesPage<T extends { created_at: string; id: string }>(
  rows: T[],
  limit: number,
): { page: T[]; hasMore: boolean; nextCursor: string | null } {
  const hasMore = rows.length > limit
  const page = rows.slice(0, limit)
  const nextCursor = hasMore && page.length > 0 ? encodeMemoryRepliesCursor(page[page.length - 1]) : null
  return { page, hasMore, nextCursor }
}

export function formatMemoryCommentsLabel(total: number): string {
  if (total <= 0) return '0 comments'
  if (total === 1) return '1 comment'
  return `${formatCount(total)} comments`
}