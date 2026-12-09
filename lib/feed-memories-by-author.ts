import type { MemoryPublic } from '@/lib/memory/types'

const AUTHOR_PAGE = 24

export type AuthorMemoriesPage = {
  memories: MemoryPublic[]
  hasMore: boolean
  nextCursor: string | null
}

/** Bounded paginated fetch for Memories tab author filter. */
export async function fetchMemoriesByUsernamePage(
  username: string,
  cursor: string | null,
): Promise<AuthorMemoriesPage> {
  const q = new URLSearchParams({ username, limit: String(AUTHOR_PAGE) })
  if (cursor) q.set('cursor', cursor)
  const res = await fetch(`/api/memories?${q}`)
  if (!res.ok) return { memories: [], hasMore: false, nextCursor: null }
  const data = (await res.json()) as {
    memories?: MemoryPublic[]
    hasMore?: boolean
    nextCursor?: string | null
  }
  return {
    memories: data.memories ?? [],
    hasMore: !!data.hasMore,
    nextCursor: data.nextCursor ?? null,
  }
}