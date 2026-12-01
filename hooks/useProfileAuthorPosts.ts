'use client'
import { useState, useEffect, useCallback } from 'react'
import type { Post } from '@/hooks/usePosts'
import {
  fetchProfileAuthorPosts,
  fetchProfileAuthorPostsOlder,
} from '@/lib/primary-tab-prefetch'
import {
  PROFILE_AUTHOR_POST_LIMIT,
  profileAuthorPostsHasMore,
} from '@/lib/profile-author-posts-constants'

/**
 * Author-scoped public posts for profile surfaces (You keepalive).
 * Avoids global feed warm + postgres_changes on posts.
 */
export function useProfileAuthorPosts(authorId: string | null, enabled: boolean) {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [hasMoreOlder, setHasMoreOlder] = useState(false)

  const load = useCallback(async (id: string) => {
    setLoading(true)
    const rows = await fetchProfileAuthorPosts(id)
    setPosts(rows)
    setHasMoreOlder(rows.length >= PROFILE_AUTHOR_POST_LIMIT)
    setLoading(false)
  }, [])

  const loadOlder = useCallback(async () => {
    if (!authorId || loadingOlder || !hasMoreOlder) return
    const oldest = posts[posts.length - 1]?.timestamp
    if (!oldest) return
    setLoadingOlder(true)
    try {
      const iso = new Date(oldest).toISOString()
      const rows = await fetchProfileAuthorPostsOlder(authorId, iso)
      if (rows.length === 0) {
        setHasMoreOlder(false)
        return
      }
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id))
        const merged = [...prev]
        for (const row of rows) {
          if (!seen.has(row.id)) merged.push(row)
        }
        setHasMoreOlder(profileAuthorPostsHasMore(merged.length, rows.length))
        return merged
      })
    } finally {
      setLoadingOlder(false)
    }
  }, [authorId, loadingOlder, hasMoreOlder, posts])

  useEffect(() => {
    if (!enabled || !authorId) {
      setPosts([])
      setLoading(false)
      setHasMoreOlder(false)
      return
    }
    void load(authorId)
  }, [enabled, authorId, load])

  return {
    posts,
    loading,
    hasMoreOlder,
    loadingOlder,
    loadOlder,
    reload: () => (authorId ? load(authorId) : undefined),
  }
}