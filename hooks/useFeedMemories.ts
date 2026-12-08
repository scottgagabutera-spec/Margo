'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MemoryPublic } from '@/lib/memory/types'
import {
  FEED_MEMORIES_STALE_MS,
  LYRICS_MIX_LIMIT,
  clearFeedMemoriesFeedCache,
  feedMemoriesUserKey,
  fetchFeedMemoriesGridPage,
  fetchFeedMemoriesLyricsMix,
  prefetchFeedMemoriesGridFirstPage,
  readFeedMemoriesFirstPageCache,
  readFeedMemoriesLyricsMixCache,
} from '@/lib/feed-memories-feed-client'

export { clearFeedMemoriesFeedCache, prefetchFeedMemoriesGridFirstPage }

/** First page for Lyrics tab interleave (no infinite scroll). */
export function useFeedMemories(enabled: boolean, userId: string | null | undefined) {
  const userKey = feedMemoriesUserKey(userId)
  const initialLyrics = readFeedMemoriesLyricsMixCache(userKey)
  const [memories, setMemories] = useState<MemoryPublic[]>(() => initialLyrics ?? [])
  const [loading, setLoading] = useState(() => enabled && !initialLyrics?.length)
  const loadedAtRef = useRef(0)
  const lyricsUserKeyRef = useRef(userKey)

  useLayoutEffect(() => {
    if (lyricsUserKeyRef.current === userKey) return
    lyricsUserKeyRef.current = userKey
    setMemories([])
    loadedAtRef.current = 0
  }, [userKey])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const cached = readFeedMemoriesLyricsMixCache(userKey)
    if (cached?.length) {
      setMemories(cached)
      loadedAtRef.current = Date.now()
      setLoading(false)
    }
    const stale = Date.now() - loadedAtRef.current > FEED_MEMORIES_STALE_MS
    if (loadedAtRef.current > 0 && !stale) return

    const run = async () => {
      setLoading(true)
      try {
        const data = await fetchFeedMemoriesLyricsMix(userKey)
        if (cancelled) return
        setMemories(data.memories || [])
        loadedAtRef.current = Date.now()
      } catch {
        if (!cancelled && loadedAtRef.current === 0) setMemories([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [enabled, userKey])

  return { memories, loading }
}

/** Paginated grid for Feed → Memories tab. */
function gridStateForUserKey(userKey: string, enabled: boolean) {
  const cached = readFeedMemoriesFirstPageCache(userKey)
  return {
    memories: cached?.memories ?? [],
    hasMore: cached?.hasMore ?? true,
    hasLoaded: !!cached,
    loading: enabled && !cached,
    cursor: cached?.nextCursor ?? null,
  }
}

export function useFeedMemoriesGrid(enabled: boolean, userId: string | null | undefined) {
  const userKey = feedMemoriesUserKey(userId)
  const initialCache = readFeedMemoriesFirstPageCache(userKey)
  const [memories, setMemories] = useState<MemoryPublic[]>(() => initialCache?.memories ?? [])
  const [loading, setLoading] = useState(() => enabled && !initialCache)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(() => initialCache?.hasMore ?? true)
  const [error, setError] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(() => !!initialCache)
  const cursorRef = useRef<string | null>(initialCache?.nextCursor ?? null)
  const gridUserKeyRef = useRef(userKey)

  useLayoutEffect(() => {
    if (gridUserKeyRef.current === userKey) return
    gridUserKeyRef.current = userKey
    const next = gridStateForUserKey(userKey, enabled)
    setMemories(next.memories)
    setHasMore(next.hasMore)
    setHasLoaded(next.hasLoaded)
    setError(false)
    setLoading(next.loading)
    cursorRef.current = next.cursor
  }, [userKey, enabled])

  const retry = useCallback(() => {
    setError(false)
    setLoading(true)
    cursorRef.current = null
    void fetchFeedMemoriesGridPage(userKey, 'reset', null)
      .then((data) => {
        const page = data.memories || []
        cursorRef.current = data.nextCursor ?? null
        setHasMore(!!data.hasMore)
        setMemories(page)
        setHasLoaded(true)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [userKey])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false

    const cached = readFeedMemoriesFirstPageCache(userKey)
    const stale = !cached || Date.now() - cached.loadedAt > FEED_MEMORIES_STALE_MS

    if (cached) {
      setMemories(cached.memories)
      cursorRef.current = cached.nextCursor
      setHasMore(cached.hasMore)
      setHasLoaded(true)
      if (!stale) {
        setLoading(false)
        setError(false)
        return
      }
      setLoading(false)
    } else {
      setLoading(true)
      setError(false)
    }

    void (async () => {
      cursorRef.current = cached?.nextCursor ?? null
      try {
        const data = await fetchFeedMemoriesGridPage(userKey, 'reset', null)
        if (cancelled) return
        const page = data.memories || []
        cursorRef.current = data.nextCursor ?? null
        setHasMore(!!data.hasMore)
        setMemories(page)
        setHasLoaded(true)
        setError(false)
      } catch {
        if (cancelled) return
        if (!cached) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [enabled, userKey])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || loading || !cursorRef.current) return
    setLoadingMore(true)
    try {
      const data = await fetchFeedMemoriesGridPage(userKey, 'more', cursorRef.current)
      const page = data.memories || []
      cursorRef.current = data.nextCursor ?? null
      setHasMore(!!data.hasMore)
      setMemories((prev) => [...prev, ...page])
    } catch {
      /* leave list as-is */
    } finally {
      setLoadingMore(false)
    }
  }, [userKey, hasMore, loading, loadingMore])

  const showSkeleton = enabled && !hasLoaded && loading && memories.length === 0 && !error
  const showEmpty =
    enabled && hasLoaded && !loading && !error && memories.length === 0

  return {
    memories,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    error,
    retry,
    showSkeleton,
    showEmpty,
  }
}