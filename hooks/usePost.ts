'use client'
import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Post } from '@/hooks/usePosts'
import { mapPostLinesRows } from '@/lib/post-lines'
import { parseAtmosphere, SONG_POST_EMBED } from '@/lib/atmosphere'
import { applyPostContentRemoved } from '@/lib/post-content-removed'
import { clearPostThreadSeed, peekPostThreadSeed } from '@/lib/post-thread-seed'

const supabase = createClient()

const POST_SELECT = `
  id,
  text,
  emotion,
  status,
  song_id,
  song_title,
  artist_name,
  artwork_url,
  youtube_video_id,
  youtube_title,
  youtube_thumbnail,
  youtube_channel,
  youtube_url,
  legacy_author_label,
  author_profile_id,
  created_at,
  parent_post_id,
  content_removed_at,
  snippet_start_sec,
  snippet_end_sec,
  profiles:author_profile_id ( username, avatar_url ),
  post_stats ( resonate_count, echo_count ),
  songs:song_id ( ${SONG_POST_EMBED} ),
  post_lines (
    id,
    position,
    text,
    song_id,
    song_title,
    artist_name,
    artwork_url,
    snippet_start_sec,
    snippet_end_sec,
    source,
    songs:song_id ( ${SONG_POST_EMBED} )
  )
`

function mapRow(row: any): Post {
  const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
  const stats = Array.isArray(row.post_stats) ? row.post_stats[0] : row.post_stats
  const linkedSong = Array.isArray(row.songs) ? row.songs[0] : row.songs

  return applyPostContentRemoved({
    id: row.id,
    text: row.text ?? undefined,
    emotion: row.emotion ?? undefined,
    status: row.status ?? undefined,
    knowledge: (row.song_title || row.artist_name || row.artwork_url || linkedSong?.artwork_url)
      ? {
          song: row.song_title ?? undefined,
          artist: row.artist_name ?? undefined,
          artwork: row.artwork_url ?? linkedSong?.artwork_url ?? null,
        }
      : undefined,
    youtubeMeta: row.youtube_video_id
      ? {
          videoId: row.youtube_video_id,
          title: row.youtube_title,
          thumbnail: row.youtube_thumbnail,
          thumbnailSm: row.youtube_thumbnail,
          channel: row.youtube_channel,
          youtubeUrl: row.youtube_url,
          embedUrl: `https://www.youtube.com/embed/${row.youtube_video_id}`,
        }
      : null,
    username: profile?.username ?? row.legacy_author_label ?? null,
    authorUid: row.author_profile_id ?? null,
    authorAvatarUrl: profile?.avatar_url ?? null,
    timestamp: row.created_at ? new Date(row.created_at).getTime() : undefined,
    resonates: stats?.resonate_count ?? 0,
    replies: stats?.echo_count ?? 0,
    songId: row.song_id ?? null,
    audioUrl: linkedSong?.audio_url ?? null,
    snippetStart: row.snippet_start_sec ?? null,
    snippetEnd: row.snippet_end_sec ?? null,
    isAiGenerated: linkedSong?.is_ai_generated ?? false,
    atmosphere: parseAtmosphere(linkedSong?.atmosphere),
    lines: mapPostLinesRows(row.post_lines),
    parentPostId: row.parent_post_id ?? null,
    contentRemovedAt: row.content_removed_at ?? null,
  })
}

async function fetchMappedPost(id: string): Promise<Post | null> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('id', id)
    .maybeSingle()
  if (error || !data) return null
  return mapRow(data)
}

const ANCESTOR_CAP = 8

/** Walk parent_post_id toward the root Moment (root first). */
export function usePostAncestors(startParentId: string | null | undefined) {
  const [ancestors, setAncestors] = useState<Post[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!startParentId) {
      setAncestors([])
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    void (async () => {
      const chain: Post[] = []
      let nextId: string | null = startParentId
      const seen = new Set<string>()
      while (nextId && chain.length < ANCESTOR_CAP && !seen.has(nextId)) {
        seen.add(nextId)
        const parent = await fetchMappedPost(nextId)
        if (!parent) break
        chain.unshift(parent)
        nextId = parent.parentPostId ?? null
      }
      if (!cancelled) {
        setAncestors(chain)
        setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [startParentId])

  return { ancestors, loading }
}

export function usePost(postId: string | null) {
  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (id: string): Promise<void> => {
    const { data, error } = await supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('id', id)
      .maybeSingle()

    if (error) {
      console.error('usePost: failed to load post', error)
      setPost(null)
      setLoading(false)
      return
    }
    setPost(data ? mapRow(data) : null)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!postId) {
      setPost(null)
      setLoading(false)
      return
    }
    const seeded = peekPostThreadSeed(postId)
    if (seeded) {
      setPost(seeded)
      setLoading(false)
    } else {
      setLoading(true)
    }
    void (async () => {
      await load(postId)
      clearPostThreadSeed(postId)
    })()

    // Requires Realtime enabled on the `posts` table (Database →
    // Replication) — same caveat as usePosts. Without it this just
    // means the post won't live-update; the initial load still works.
    // Unique topic per mount — Supabase reuses channel instances by name; a fixed
    // `post-detail:${postId}` collides after subscribe() on fast remounts (Sentry).
    const channel = supabase
      .channel(`post-detail:${postId}:${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts', filter: `id=eq.${postId}` },
        () => { void load(postId) },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [postId, load])

  return { post, loading }
}