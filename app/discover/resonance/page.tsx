'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DiscoverVibeFilterRow } from '@/components/discover-vibe-filter-row'
import { DiscoverViewMoreShell } from '@/components/discover-view-more-shell'
import { DiscoverBatchedGrid } from '@/components/discover-batched-grid'
import { DiscoverResonanceSortSwitch } from '@/components/discover-resonance-sort-switch'
import { ResonanceCard } from '@/components/resonance-card'
import type { Post } from '@/hooks/usePosts'
import { useSongs } from '@/hooks/useSongs'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { createClient } from '@/lib/supabase/client'
import { subscribeAudioEngine } from '@/lib/audio-engine'
import { playResonancePost, queueResonancePost } from '@/lib/resonance-snippet'
import { DISCOVER_VM_BATCH } from '@/lib/discover-view-more-layout'
import {
  fetchDiscoverResonancePage,
  vibeParamFromChip,
  type DiscoverResonanceKeysetCursor,
  type DiscoverResonanceSort,
} from '@/lib/discovery/list-discover-resonance'

const supabase = createClient()

export default function ResonanceCatalogPage() {
  const { songs, loading: songsLoading } = useSongs()
  const { requireAuth } = useAuthGate()
  const [vibe, setVibe] = useState('ALL')
  const [sort, setSort] = useState<DiscoverResonanceSort>('default')
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const cursorRef = useRef<DiscoverResonanceKeysetCursor | null>(null)
  const hasMoreRef = useRef(true)
  const [hasMore, setHasMore] = useState(true)
  const loadInflightRef = useRef(false)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [bufferingId, setBufferingId] = useState<string | null>(null)

  const songsById = useMemo(() => new Map(songs.map(s => [s.id, s])), [songs])

  const loadPage = useCallback(async (append: boolean, sortMode: DiscoverResonanceSort, vibeChip: string) => {
    if (loadInflightRef.current) return
    if (append && !hasMoreRef.current) return
    loadInflightRef.current = true
    if (!append) setLoading(true)
    try {
      const page = await fetchDiscoverResonancePage(supabase, {
        sort: sortMode,
        vibe: vibeParamFromChip(vibeChip),
        pageSize: DISCOVER_VM_BATCH.resonance,
        cursor: append ? cursorRef.current : null,
      })
      const more = page.nextCursor != null
      hasMoreRef.current = more
      setHasMore(more)
      cursorRef.current = page.nextCursor
      setPosts((prev) => {
        if (!append) return page.posts
        const seen = new Set(prev.map((p) => p.id))
        const extra = page.posts.filter((p) => !seen.has(p.id))
        return [...prev, ...extra]
      })
    } catch (e) {
      console.error('Failed to load resonance posts:', e)
    } finally {
      loadInflightRef.current = false
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    cursorRef.current = null
    hasMoreRef.current = true
    setHasMore(true)
    void loadPage(false, sort, vibe)
  }, [sort, vibe, loadPage])

  const loadMore = useCallback(() => {
    void loadPage(true, sort, vibe)
  }, [loadPage, sort, vibe])

  useEffect(() => {
    return subscribeAudioEngine(state => {
      if (!state.playing || state.mode !== 'snippet') {
        setPlayingId(null)
        setBufferingId(null)
        return
      }
      const match = posts.find(p => p.songId === state.songId && p.text === state.snippet?.lineText)
      setPlayingId(match?.id ?? null)
      setBufferingId(state.buffering && match ? match.id : null)
    })
  }, [posts])

  const playPost = (post: Post, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!post.songId) return
    playResonancePost(post, songsById.get(post.songId))
  }

  const queuePost = (post: Post, mode: 'next' | 'add') => {
    if (!requireAuth()) return
    if (!post.songId) return
    queueResonancePost(post, songsById.get(post.songId), mode)
  }

  const resetKey = `${sort}:${vibe}:${posts.length}`
  const gridLoading = loading || (songsLoading && posts.length === 0)

  return (
    <DiscoverViewMoreShell
      title="Resonance"
      gridKind="resonance"
      vibeFilters={<DiscoverVibeFilterRow selected={vibe} onSelect={setVibe} />}
      titleRowEnd={<DiscoverResonanceSortSwitch value={sort} onChange={setSort} />}
    >
      <DiscoverBatchedGrid
        kind="resonance"
        items={posts}
        batchSize={DISCOVER_VM_BATCH.resonance}
        resetKey={resetKey}
        loading={gridLoading}
        skeletonCount={DISCOVER_VM_BATCH.resonance}
        getKey={p => p.id}
        emptyMessage="Nothing here yet."
        onAtEnd={hasMore ? loadMore : undefined}
        renderItem={post => (
          <ResonanceCard
            post={post}
            variant="grid"
            isPlaying={playingId === post.id}
            isBuffering={bufferingId === post.id}
            onPlay={(e) => playPost(post, e)}
            onSelectVibe={setVibe}
            onPlayNext={() => queuePost(post, 'next')}
            onAddQueue={() => queuePost(post, 'add')}
          />
        )}
      />
    </DiscoverViewMoreShell>
  )
}