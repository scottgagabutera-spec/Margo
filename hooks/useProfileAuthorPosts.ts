'use client'
import { useState, useEffect, useCallback } from 'react'
import type { Post } from '@/hooks/usePosts'
import { fetchProfileAuthorPosts } from '@/lib/primary-tab-prefetch'

/**
 * Author-scoped public posts for profile surfaces (You keepalive).
 * Avoids global feed warm + postgres_changes on posts.
 */
export function useProfileAuthorPosts(authorId: string | null, enabled: boolean) {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async (id: string) => {
    setLoading(true)
    const rows = await fetchProfileAuthorPosts(id)
    setPosts(rows)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!enabled || !authorId) {
      setPosts([])
      setLoading(false)
      return
    }
    void load(authorId)
  }, [enabled, authorId, load])

  return { posts, loading, reload: () => (authorId ? load(authorId) : undefined) }
}