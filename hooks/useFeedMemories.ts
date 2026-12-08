'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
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
} from '@/lib/feed-memories-feed-client'

export { clearFeedMemoriesFeedCache, prefetchFeedMemoriesGridFirstPage }

/** First page for Lyrics tab interleave (no infinite scroll). */
export function useFeedMemories(enabled: boolean, userId: string | null | undefined) {
  const userKey = feedMemoriesUserKey(userId)
  const [memories, setMemories] = useState<MemoryPublic[]>([])
  const [loading, setLoading] = useState(false)
  const loadedAtRef = useRef(0)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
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
export function useFeedMemoriesGrid(enabled: boolean, userId: string | null | undefined) {
  const userKey = feedMemoriesUserKey(userId)
  const initialCache = readFeedMemoriesFirstPageCache(userKey)
  const [memories, setMemories] = useState<MemoryPublic[]>(() => initialCache?.memories ?? [])
  const [loading, setLoading] = useState(
    () => enabled && !initialCache,
  )
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(() => initialCache?.hasMore ?? true)
  const [error, setError] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(() => !!initialCache)
  const cursorRef = useRef<string | null>(initialCache?.nextCursor ?? null)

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