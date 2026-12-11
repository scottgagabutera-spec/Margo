'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { PromoteQueueCard, type PromoteQueueUpdateOptions } from '@/components/promote/promote-queue-card'
import { useRegisterNavBack } from '@/components/nav-back'
import { createClient } from '@/lib/supabase/client'
import { useIdentity } from '@/hooks/useIdentity'
import { TYPE, UI_FONT } from '@/lib/fonts'
import { buildPromoteQueueMoment } from '@/lib/promote/build-queue-moment'
import { publishQueueMomentVideo } from '@/lib/promote/publish-client'
import { clearMomentVideoCache } from '@/lib/moment-export/video/moment-video-cache'
import {
  readPromoteQueueSessionCache,
  writePromoteQueueSessionCache,
} from '@/lib/promote/promote-queue-session-cache'
import type { PromoteQueueRow } from '@/lib/promote/types'
import { PromoteInlineStatus, PromotePageFrame } from '@/components/promote/promote-page-shell'
import { PromotePremiumMessageProvider } from '@/components/promote/promote-premium-message'
import { PromoteQueueSkeleton } from '@/components/promote/promote-queue-skeleton'
import { resolveCatalogPlaybackMediaUrl } from '@/lib/r2/resolve-catalog-playback-url'
import { resolveExportMediaFetchUrl } from '@/lib/moment-export/video/resolve-export-media-url'
import { warmUrl } from '@/lib/audio-engine'
import {
  getPromoteQueueAudioEntry,
  isPromoteQueueAudioReady,
} from '@/lib/promote/promote-queue-audio-ready'

const font = UI_FONT
const supabase = createClient()

function StudioPromotePageInner() {
  const { user, identity, loading: identityLoading } = useIdentity()
  const cachedOnMount = readPromoteQueueSessionCache()
  const [items, setItems] = useState<PromoteQueueRow[]>(() => cachedOnMount ?? [])
  const [audioByPost, setAudioByPost] = useState<Record<string, {
    songId: string | null
    audioUrl: string | null
    snippetStart: number | null
    snippetEnd: number | null
  }>>({})
  const [audioByPostHydrated, setAudioByPostHydrated] = useState(false)
  const [bootstrapping, setBootstrapping] = useState(() => !cachedOnMount)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const autopublishAttempted = useRef<string | null>(null)
  const publishAbortHandlers = useRef<Set<() => void>>(new Set())
  const lastFetchAtRef = useRef(cachedOnMount ? Date.now() : 0)
  const initialQueueLoadRef = useRef(false)
  const isActiveArtist = identity?.isArtist && identity.artistStatus === 'active'
  const hasQueueSnapshot = items.length > 0
  const visibilityRatios = useRef(new Map<string, number>())
  const [visibleCardId, setVisibleCardId] = useState<string | null>(null)
  const [activePreviewCardId, setActivePreviewCardId] = useState<string | null>(null)

  const reportCardVisibility = useCallback((id: string, ratio: number) => {
    visibilityRatios.current.set(id, ratio)
    let bestId: string | null = null
    let best = 0.5
    for (const [cid, r] of visibilityRatios.current) {
      if (r > best) {
        best = r
        bestId = cid
      }
    }
    setVisibleCardId((prev) => (prev === bestId ? prev : bestId))
  }, [])

  useEffect(() => {
    if (!visibleCardId) return
    const item = items.find((i) => i.id === visibleCardId)
    if (!item) return
    const audio = item.sourcePostId
      ? audioByPost[item.sourcePostId]
      : audioByPost[item.id]
    const start = audio?.snippetStart
    const raw = audio?.audioUrl
    if (!raw || start == null) return
    const fetchUrl = resolveExportMediaFetchUrl(raw)
    warmUrl(fetchUrl, Math.max(0, start))
  }, [visibleCardId, items, audioByPost])

  const registerPublishAbort = useCallback((abort: () => void) => {
    publishAbortHandlers.current.add(abort)
    return () => {
      publishAbortHandlers.current.delete(abort)
    }
  }, [])

  const cancelPendingPublishes = useCallback(() => {
    for (const abort of publishAbortHandlers.current) abort()
    publishAbortHandlers.current.clear()
  }, [])

  const loadQueue = useCallback(async (options?: PromoteQueueUpdateOptions) => {
    const hasSnapshot =
      options?.silent === true
      || items.length > 0
      || readPromoteQueueSessionCache() != null
    const silent = options?.silent ?? hasSnapshot
    if (silent) setRefreshing(true)
    else setBootstrapping(true)
    setError(null)
    try {
      const res = await fetch('/api/promote/queue', { credentials: 'include' })
      if (!res.ok) {
        setError('Could not load promotion queue.')
        if (!silent) setItems([])
        return
      }
      const json = await res.json()
      const next = (json.items || []) as PromoteQueueRow[]
      setItems(next)
      writePromoteQueueSessionCache(next)
      lastFetchAtRef.current = Date.now()
    } finally {
      setBootstrapping(false)
      setRefreshing(false)
    }
  }, [items.length])

  useEffect(() => {
    if (identityLoading) return
    if (!isActiveArtist) return
    if (initialQueueLoadRef.current) return
    initialQueueLoadRef.current = true
    const cached = readPromoteQueueSessionCache()
    void loadQueue({ silent: hasQueueSnapshot || (cached?.length ?? 0) > 0 })
  }, [identityLoading, isActiveArtist, loadQueue, hasQueueSnapshot])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return
      if (!isActiveArtist || identityLoading) return
      if (Date.now() - lastFetchAtRef.current < 2 * 60 * 1000) return
      void loadQueue({ silent: true })
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [identityLoading, isActiveArtist, loadQueue])

  const postIds = useMemo(
    () => items.map((i) => i.sourcePostId).filter(Boolean) as string[],
    [items],
  )
  const songIds = useMemo(
    () => [...new Set(items.map((i) => i.sourceSongId).filter(Boolean))] as string[],
    [items],
  )

  useEffect(() => {
    if (postIds.length === 0 && songIds.length === 0) {
      setAudioByPostHydrated(true)
      return
    }
    setAudioByPostHydrated(false)
    let cancelled = false
    void (async () => {
      const [postsRes, songsRes] = await Promise.all([
        postIds.length
          ? supabase
            .from('posts')
            .select('id, song_id, snippet_start_sec, snippet_end_sec, songs:song_id ( audio_url )')
            .in('id', postIds)
          : Promise.resolve({ data: [] as Record<string, unknown>[] }),
        songIds.length
          ? supabase.from('songs').select('id, audio_url').in('id', songIds)
          : Promise.resolve({ data: [] as Array<{ id: string; audio_url: string | null }> }),
      ])

      if (cancelled) return
      const audioBySong = new Map(
        (songsRes.data || []).map((s) => [s.id, s.audio_url]),
      )
      const map: typeof audioByPost = {}
      for (const row of postsRes.data || []) {
        const song = Array.isArray(row.songs) ? row.songs[0] : row.songs
        const songId = (row.song_id as string | null) ?? null
        map[row.id as string] = {
          songId,
          audioUrl: (song as { audio_url?: string } | null)?.audio_url
            ?? (songId ? audioBySong.get(songId) ?? null : null),
          snippetStart: row.snippet_start_sec as number | null,
          snippetEnd: row.snippet_end_sec as number | null,
        }
      }
      for (const item of items) {
        const songId = item.sourceSongId ?? null
        const fallbackAudio = songId ? audioBySong.get(songId) ?? null : null
        const snippetStart = item.snippetStartSec
        const snippetEnd = item.snippetEndSec
        if (item.sourcePostId) {
          const postKey = item.sourcePostId
          const entry = map[postKey] ?? {
            songId,
            audioUrl: fallbackAudio,
            snippetStart,
            snippetEnd,
          }
          if (!entry.audioUrl && fallbackAudio) entry.audioUrl = fallbackAudio
          if (entry.snippetStart == null && snippetStart != null) entry.snippetStart = snippetStart
          if (entry.snippetEnd == null && snippetEnd != null) entry.snippetEnd = snippetEnd
          if (!entry.songId && songId) entry.songId = songId
          map[postKey] = entry
        } else if (songId) {
          map[item.id] = {
            songId,
            audioUrl: fallbackAudio,
            snippetStart,
            snippetEnd,
          }
        }
      }
      for (const item of items) {
        const key = item.sourcePostId ?? item.id
        const entry = map[key]
        if (!entry?.audioUrl) continue
        const songId = entry.songId ?? item.sourceSongId
        if (!songId) continue
        entry.audioUrl = resolveCatalogPlaybackMediaUrl(entry.audioUrl, {
          profileId: item.profileId,
          songId,
          songTitle: item.songTitle,
          artistName: item.artistName,
        }) ?? entry.audioUrl
      }
      setAudioByPost(map)
      if (!cancelled) setAudioByPostHydrated(true)
    })()
    return () => {
      cancelled = true
      setAudioByPostHydrated(false)
    }
  }, [postIds, songIds, items])

  useEffect(() => {
    const queueId = searchParams.get('autopublish')
    if (!queueId || items.length === 0) return
    if (autopublishAttempted.current === queueId) return
    const item = items.find((i) => i.id === queueId && i.status === 'approved')
    if (!item) return
    if (!isPromoteQueueAudioReady(item, audioByPost, audioByPostHydrated)) return
    autopublishAttempted.current = queueId
    const audio = getPromoteQueueAudioEntry(item, audioByPost)
    const songId = audio?.songId ?? item.sourceSongId ?? null
    const moment = buildPromoteQueueMoment(item, {
      songId,
      audioUrl: audio?.audioUrl ?? null,
      snippetStart: audio?.snippetStart ?? item.snippetStartSec,
      snippetEnd: audio?.snippetEnd ?? item.snippetEndSec,
    }, songId ? {
      profileId: item.profileId,
      songId,
      songTitle: item.songTitle,
      artistName: item.artistName,
    } : null)
    clearMomentVideoCache()
    void publishQueueMomentVideo(queueId, moment)
      .then(() => loadQueue({ silent: true }))
      .catch((err) => {
        if ((err as Error)?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Auto-publish failed')
        }
      })
  }, [searchParams, items, audioByPost, audioByPostHydrated, loadQueue])

  const handleBack = useCallback(() => {
    cancelPendingPublishes()
  }, [cancelPendingPublishes])

  useRegisterNavBack({
    fallbackHref: '/studio',
    onBack: handleBack,
  })

  if (identityLoading && !hasQueueSnapshot) {
    return (
      <PromotePageFrame>
        <PromoteQueueSkeleton />
      </PromotePageFrame>
    )
  }

  if (!identityLoading && (!user || !isActiveArtist)) {
    return (
      <PromotePageFrame>
        <p style={{ color: 'var(--text-secondary)', fontSize: TYPE.secondary, marginTop: '16px', fontFamily: font }}>
          Auto-Promote is available to active verified artists only.
        </p>
      </PromotePageFrame>
    )
  }

  if (bootstrapping && !hasQueueSnapshot) {
    return (
      <PromotePageFrame>
        <PromoteQueueSkeleton />
      </PromotePageFrame>
    )
  }

  return (
    <PromotePremiumMessageProvider>
    <PromotePageFrame>
      {refreshing && (
        <PromoteInlineStatus message="Updating queue…" tone="gold" />
      )}
      <h1 style={{ fontFamily: font, fontSize: TYPE.pageTitle, fontWeight: 600, margin: '0 0 8px' }}>
        Promotion queue
      </h1>
      <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-secondary)', marginBottom: '8px' }}>
        Review size, color, effect, and platforms, then Approve and Publish.
      </p>
      <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-muted)', marginBottom: '8px' }}>
        Pending, rejected, published, and failed items leave this list after 2 hours.
      </p>
      <Link href="/settings" style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--gold)', textDecoration: 'none' }}>
        Connected accounts & preferences
      </Link>

      {error && (
        <p style={{ fontFamily: font, color: 'var(--text-secondary)', marginTop: '16px' }}>{error}</p>
      )}

      <div style={{ marginTop: '24px' }}>
        {items.length === 0 ? (
          <p style={{ fontFamily: font, fontSize: TYPE.body, color: 'var(--text-secondary)' }}>
            No queued posts. Use &ldquo;Promote to YouTube&rdquo; on one of your Moments to add it here.
          </p>
        ) : (
          items.map((item) => {
            const audio = item.sourcePostId
              ? audioByPost[item.sourcePostId]
              : audioByPost[item.id]
            return (
              <PromoteQueueCard
                key={item.id}
                item={item}
                songId={audio?.songId ?? item.sourceSongId}
                audioUrl={audio?.audioUrl ?? null}
                snippetStart={audio?.snippetStart ?? item.snippetStartSec}
                snippetEnd={audio?.snippetEnd ?? item.snippetEndSec}
                onUpdated={(options) => void loadQueue(options)}
                onPublishAbortRegister={registerPublishAbort}
                scrollActive={visibleCardId === item.id}
                activePreviewCardId={activePreviewCardId}
                onPreviewExclusive={setActivePreviewCardId}
                onVisibilityReport={reportCardVisibility}
              />
            )
          })
        )}
      </div>
    </PromotePageFrame>
    </PromotePremiumMessageProvider>
  )
}

function StudioPromotePageFallback() {
  return (
    <PromotePageFrame>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-busy="true" aria-label="Loading promote queue">
        {[0, 1].map((i) => (
          <div
            key={i}
            style={{
              height: 120,
              borderRadius: 16,
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}
          />
        ))}
      </div>
    </PromotePageFrame>
  )
}

export default function StudioPromotePage() {
  return (
    <Suspense fallback={<StudioPromotePageFallback />}>
      <StudioPromotePageInner />
    </Suspense>
  )
}
