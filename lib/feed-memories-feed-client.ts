import type { MemoryPublic } from '@/lib/memory/types'

export const FEED_MEMORIES_STALE_MS = 90_000
const GRID_PAGE_SIZE = 12
const LYRICS_MIX_LIMIT = 24

export type FeedMemoriesResponse = {
  memories?: MemoryPublic[]
  nextCursor?: string | null
  hasMore?: boolean
}

export function feedMemoriesUserKey(userId: string | null | undefined): string {
  return userId ?? 'anon'
}

type FirstPageCache = {
  userKey: string
  memories: MemoryPublic[]
  nextCursor: string | null
  hasMore: boolean
  loadedAt: number
}

let firstPageCache: FirstPageCache | null = null
let lyricsMixCache: { userKey: string; memories: MemoryPublic[]; loadedAt: number } | null = null
const inflight = new Map<string, Promise<FeedMemoriesResponse>>()

export function clearFeedMemoriesFeedCache(): void {
  firstPageCache = null
  lyricsMixCache = null
  inflight.clear()
}

export function readFeedMemoriesFirstPageCache(
  userKey: string,
): FirstPageCache | null {
  if (!firstPageCache || firstPageCache.userKey !== userKey) return null
  return firstPageCache
}

export function readFeedMemoriesLyricsMixCache(userKey: string): MemoryPublic[] | null {
  if (!lyricsMixCache || lyricsMixCache.userKey !== userKey) return null
  if (Date.now() - lyricsMixCache.loadedAt > FEED_MEMORIES_STALE_MS) return null
  return lyricsMixCache.memories
}

function requestKey(userKey: string, params: URLSearchParams): string {
  return `${userKey}:${params.toString()}`
}

async function fetchFeedMemories(
  params: URLSearchParams,
  userKey: string,
): Promise<FeedMemoriesResponse> {
  const key = requestKey(userKey, params)
  const existing = inflight.get(key)
  if (existing) return existing

  const work = (async () => {
    const res = await fetch(`/api/memories/feed?${params.toString()}`)
    if (!res.ok) {
      throw new Error(`memories_feed_${res.status}`)
    }
    return (await res.json()) as FeedMemoriesResponse
  })()

  inflight.set(key, work)
  try {
    return await work
  } finally {
    inflight.delete(key)
  }
}

function isFirstGridPage(params: URLSearchParams): boolean {
  return (
    !params.get('cursor') &&
    Number.parseInt(params.get('limit') || String(GRID_PAGE_SIZE), 10) === GRID_PAGE_SIZE
  )
}

export async function fetchFeedMemoriesGridPage(
  userKey: string,
  mode: 'reset' | 'more',
  cursor: string | null,
): Promise<FeedMemoriesResponse> {
  if (mode === 'reset') {
    const lyrics = readFeedMemoriesLyricsMixCache(userKey)
    if (lyrics && lyrics.length >= GRID_PAGE_SIZE) {
      const slice = lyrics.slice(0, GRID_PAGE_SIZE)
      const data: FeedMemoriesResponse = {
        memories: slice,
        nextCursor: lyrics.length > GRID_PAGE_SIZE ? lyrics[GRID_PAGE_SIZE - 1]?.createdAt ?? null : null,
        hasMore: lyrics.length > GRID_PAGE_SIZE,
      }
      firstPageCache = {
        userKey,
        memories: slice,
        nextCursor: data.nextCursor ?? null,
        hasMore: !!data.hasMore,
        loadedAt: Date.now(),
      }
      return data
    }
  }

  const params = new URLSearchParams({ limit: String(GRID_PAGE_SIZE) })
  if (mode === 'more' && cursor) params.set('cursor', cursor)

  const data = await fetchFeedMemories(params, userKey)

  if (mode === 'reset' && isFirstGridPage(params)) {
    firstPageCache = {
      userKey,
      memories: data.memories || [],
      nextCursor: data.nextCursor ?? null,
      hasMore: !!data.hasMore,
      loadedAt: Date.now(),
    }
  }

  return data
}

/** @deprecated Removed intent prefetch — grid reuses lyrics mix cache when available. */
export function prefetchFeedMemoriesGridFirstPage(_userKey: string): void {
  /* no-op */
}

export async function fetchFeedMemoriesLyricsMix(userKey: string): Promise<FeedMemoriesResponse> {
  const cached = readFeedMemoriesLyricsMixCache(userKey)
  if (cached?.length) {
    return { memories: cached, hasMore: cached.length >= LYRICS_MIX_LIMIT }
  }

  const params = new URLSearchParams({ limit: String(LYRICS_MIX_LIMIT) })
  const data = await fetchFeedMemories(params, userKey)
  lyricsMixCache = {
    userKey,
    memories: data.memories || [],
    loadedAt: Date.now(),
  }
  return data
}

export { GRID_PAGE_SIZE, LYRICS_MIX_LIMIT }