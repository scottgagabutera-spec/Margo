'use client'

import { useState, useRef, useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { useSongs, Song } from '@/hooks/useSongs'
import { useLyricMoments } from '@/hooks/useLyricMoments'
import { usePosts } from '@/hooks/usePosts'
import type { Post } from '@/hooks/usePosts'
import { SongPreviewSheet } from '@/components/song-preview-sheet'
import { LyricMomentCard } from '@/components/lyric-moment-card'
import { ResonanceCard } from '@/components/resonance-card'
import { DiscoverVibeFilterRow } from '@/components/discover-vibe-filter-row'
import { DiscoverSectionHeader, DiscoverPlayAllButton } from '@/components/discover-section-header'
import { DiscoverHorizontalScrollRow } from '@/components/discover-horizontal-scroll-row'
import { DiscoverHomeSongTile, DiscoverHomeArtistTile } from '@/components/discover-home-tiles'
import { buildLyricMomentsFromRows, momentPlayingKey, type LyricMoment } from '@/lib/lyric-moments-board'
import { playLyricMomentPool, queueLyricMoment } from '@/lib/lyric-moment-playback'
import { playResonancePost, queueResonancePost } from '@/lib/resonance-snippet'
import {
  filterMomentsByVibe,
  filterSongsByVibe,
  songIdsForVibeFromMomentRows,
} from '@/lib/discover-view-more-logic'
import {
  fetchDiscoverResonancePage,
  vibeParamFromChip,
  type DiscoverResonanceKeysetCursor,
} from '@/lib/discovery/list-discover-resonance'
import { capDiscoverHomeSongs, lyricMomentsStableKey } from '@/lib/discover-home-logic'
import { DISCOVER_HOME_BATCH, DISCOVER_HOME_NEAR_END_TILES } from '@/lib/discover-home-batch'
import { useDiscoverCarouselWindow } from '@/hooks/use-discover-carousel-window'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useNotifications } from '@/hooks/useNotifications'
import { useMessaging } from '@/hooks/useMessaging'
import { createClient } from '@/lib/supabase/client'
import { PullToRefresh } from '@/components/pull-to-refresh'
import { NewItemsPill } from '@/components/new-items-pill'
import { useNewItemsBuffer } from '@/hooks/useNewItemsBuffer'
import { getPrimaryTabPaneEl, usePrimaryTab } from '@/components/primary-tab-shell'
import { useMargoExactScroll } from '@/hooks/useMargoExactScroll'
import { useDiscoverTopChromeHide } from '@/hooks/useDiscoverTopChromeHide'
import { useMargoMobileViewport } from '@/components/stories/stories-dock'
import { subscribeAudioEngine, togglePlayPause } from '@/lib/audio-engine'
import {
  fetchDiscoverArtistsPage,
  type DiscoverArtistsKeysetCursor,
} from '@/lib/discovery/list-discover-artists'
import { orderLyricMomentsForDiscover } from '@/lib/discovery/discover-moments-order'
import { utcDayKey } from '@/lib/shorts-shelf-rotation'

const supabase = createClient()

interface ArtistPreview {
  id: string
  username: string | null
  displayName: string | null
  avatarUrl: string | null
}

function SectionBlock({
  reserveHeight,
  loading,
  skeleton,
  children,
  hidden,
}: {
  reserveHeight: number
  loading?: boolean
  skeleton: React.ReactNode
  children: ReactNode
  hidden?: boolean
}) {
  if (hidden) return null
  return (
    <section style={{ marginBottom: '22px', minHeight: reserveHeight }} data-discover-section>
      {loading ? skeleton : children}
    </section>
  )
}

function MomentRowSkeleton() {
  return (
    <DiscoverHorizontalScrollRow>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="discover-home-moment-card discover-home-skeleton" style={{ height: '168px' }} aria-hidden />
      ))}
    </DiscoverHorizontalScrollRow>
  )
}

function TileRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <DiscoverHorizontalScrollRow>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="discover-home-skeleton" style={{ width: '104px', height: '130px', flexShrink: 0, borderRadius: '12px' }} aria-hidden />
      ))}
    </DiscoverHorizontalScrollRow>
  )
}

export default function DiscoverPage() {
  const { isTabActive } = usePrimaryTab()
  const discoverLive = isTabActive('discover')
  const isMobileViewport = useMargoMobileViewport()
  useDiscoverTopChromeHide(discoverLive && isMobileViewport === true)
  useEffect(() => {
    if (!discoverLive || isMobileViewport !== true) return
    document.documentElement.setAttribute('data-margo-chrome-search-in-pill', 'discover')
    return () => document.documentElement.removeAttribute('data-margo-chrome-search-in-pill')
  }, [discoverLive, isMobileViewport])
  useMargoExactScroll({
    pageKey: 'primary:discover',
    enabled: discoverLive,
    scroller: 'element',
    getScroller: () => getPrimaryTabPaneEl('discover'),
  })
  const {
    songs,
    loading: songsLoading,
    refetch,
    loadMore: loadMoreSongs,
    hasMore: songsHasMore,
  } = useSongs({ enabled: discoverLive, scope: 'discover-home' })
  const {
    moments: momentRows,
    songAtomsBySongId,
    curatedBySongId,
    loading: momentsLoading,
    refetch: refetchMoments,
    loadMore: loadMoreMoments,
    hasMore: momentsHasMore,
  } = useLyricMoments({ enabled: discoverLive, scope: 'discover-home' })
  const { posts: livePosts, loading: postsLoading, reload: reloadPosts } = usePosts({ enabled: discoverLive })
  const {
    items: posts,
    pendingCount,
    flushPending,
    applyImmediate,
  } = useNewItemsBuffer(livePosts)
  const [ptrBusy, setPtrBusy] = useState(false)
  const [preview, setPreview] = useState<Song | null>(null)
  const [selectedVibe, setSelectedVibe] = useState('ALL')
  const [allMoments, setAllMoments] = useState<LyricMoment[]>([])
  const momentsStableKeyRef = useRef<string | null>(null)
  const [playingKey, setPlayingKey] = useState<string | null>(null)
  const [bufferingKey, setBufferingKey] = useState<string | null>(null)
  const { requireAuth } = useAuthGate()
  const { refetch: refetchNotifications } = useNotifications()
  const { refetch: refetchMessages } = useMessaging()
  const playingRef = useRef(false)

  const [artists, setArtists] = useState<ArtistPreview[]>([])
  const [artistsLoading, setArtistsLoading] = useState(true)
  const artistsCursorRef = useRef<DiscoverArtistsKeysetCursor | null>(null)
  const artistsHasMoreRef = useRef(true)
  const artistsLoadInflightRef = useRef(false)

  const [resonancePosts, setResonancePosts] = useState<Post[]>([])
  const [resonanceLoading, setResonanceLoading] = useState(true)
  const resonanceCursorRef = useRef<DiscoverResonanceKeysetCursor | null>(null)
  const resonanceHasMoreRef = useRef(true)
  const [resonanceHasMore, setResonanceHasMore] = useState(true)
  const resonanceLoadInflightRef = useRef(false)

  const fetchArtistsPage = useCallback(async (append: boolean) => {
    if (artistsLoadInflightRef.current) return
    if (append && !artistsHasMoreRef.current) return
    artistsLoadInflightRef.current = true
    try {
      const page = await fetchDiscoverArtistsPage(supabase, {
        sort: 'default',
        pageSize: DISCOVER_HOME_BATCH,
        cursor: append ? artistsCursorRef.current : null,
      })
      artistsHasMoreRef.current = page.nextCursor != null
      artistsCursorRef.current = page.nextCursor
      const mapped = page.artists.map((a) => ({
        id: a.id,
        username: a.username,
        displayName: a.displayName,
        avatarUrl: a.avatarUrl,
      }))
      setArtists((prev) => {
        if (!append) return mapped
        const byId = new Map(prev.map((a) => [a.id, a] as const))
        for (const row of mapped) byId.set(row.id, row)
        return [...byId.values()]
      })
    } catch (e) {
      console.error('Failed to load artists:', e)
    } finally {
      artistsLoadInflightRef.current = false
      if (!append) setArtistsLoading(false)
    }
  }, [])

  const loadMoreArtists = useCallback(() => {
    void fetchArtistsPage(true)
  }, [fetchArtistsPage])

  const artistsLoadedRef = useRef(false)
  useEffect(() => {
    if (!discoverLive) return
    if (artistsLoadedRef.current && artists.length > 0) return
    artistsCursorRef.current = null
    artistsHasMoreRef.current = true
    setArtistsLoading(artists.length === 0)
    void fetchArtistsPage(false).then(() => {
      artistsLoadedRef.current = true
    })
  }, [discoverLive, fetchArtistsPage, artists.length])

  const songCreatedAtById = useMemo(
    () => new Map(songs.map((s) => [s.id, s.createdAt])),
    [songs],
  )

  useEffect(() => {
    const key = lyricMomentsStableKey(momentRows)
    if (key === momentsStableKeyRef.current && allMoments.length > 0) return
    if (momentRows.length === 0 && allMoments.length === 0) return
    momentsStableKeyRef.current = key
    const built = buildLyricMomentsFromRows(momentRows, songAtomsBySongId, {
      curatedBySongId,
      shuffle: false,
    })
    const now = new Date()
    setAllMoments(
      orderLyricMomentsForDiscover(built, songCreatedAtById, utcDayKey(now), now),
    )
  }, [momentRows, songAtomsBySongId, curatedBySongId, songCreatedAtById, allMoments.length])

  useEffect(() => {
    return subscribeAudioEngine(state => {
      if (!state.playing || state.mode === 'idle' || state.mode === 'full') {
        setPlayingKey(null)
        setBufferingKey(null)
      } else if (state.snippet) {
        const key = `${state.songId}_${state.snippet.lineIndex}`
        setPlayingKey(key)
        setBufferingKey(state.buffering ? key : null)
      }
    })
  }, [])

  const filteredMoments = useMemo(
    () => filterMomentsByVibe(allMoments, selectedVibe),
    [allMoments, selectedVibe],
  )

  const vibeSongIds = useMemo(
    () => songIdsForVibeFromMomentRows(momentRows, selectedVibe),
    [momentRows, selectedVibe],
  )

  const filteredSongs = useMemo(
    () => capDiscoverHomeSongs(filterSongsByVibe(songs, vibeSongIds)),
    [songs, vibeSongIds],
  )

  const fetchResonancePage = useCallback(async (append: boolean) => {
    if (resonanceLoadInflightRef.current) return
    if (append && !resonanceHasMoreRef.current) return
    resonanceLoadInflightRef.current = true
    try {
      const page = await fetchDiscoverResonancePage(supabase, {
        sort: 'default',
        vibe: vibeParamFromChip(selectedVibe),
        pageSize: DISCOVER_HOME_BATCH,
        cursor: append ? resonanceCursorRef.current : null,
      })
      const more = page.nextCursor != null
      resonanceHasMoreRef.current = more
      setResonanceHasMore(more)
      resonanceCursorRef.current = page.nextCursor
      setResonancePosts((prev) => {
        if (!append) return page.posts
        const seen = new Set(prev.map((p) => p.id))
        return [...prev, ...page.posts.filter((p) => !seen.has(p.id))]
      })
    } catch (e) {
      console.error('Failed to load resonance row:', e)
    } finally {
      resonanceLoadInflightRef.current = false
      if (!append) setResonanceLoading(false)
    }
  }, [selectedVibe])

  const loadMoreResonance = useCallback(() => {
    void fetchResonancePage(true)
  }, [fetchResonancePage])

  useEffect(() => {
    if (!discoverLive) return
    resonanceCursorRef.current = null
    resonanceHasMoreRef.current = true
    setResonanceHasMore(true)
    setResonanceLoading(true)
    void fetchResonancePage(false)
  }, [discoverLive, selectedVibe, fetchResonancePage])

  const onNeedMoreMoments = useCallback(() => {
    if (momentsHasMore) void loadMoreMoments()
  }, [loadMoreMoments, momentsHasMore])

  const onNeedMoreSongs = useCallback(() => {
    if (songsHasMore) void loadMoreSongs()
  }, [loadMoreSongs, songsHasMore])

  const onNeedMoreArtists = useCallback(() => {
    if (artistsHasMoreRef.current) void loadMoreArtists()
  }, [loadMoreArtists])

  const {
    visible: visibleMoments,
    onNearEnd: onMomentsNearEnd,
    nearEndTiles,
  } = useDiscoverCarouselWindow(filteredMoments, onNeedMoreMoments)

  const {
    visible: visibleSongs,
    onNearEnd: onSongsNearEnd,
  } = useDiscoverCarouselWindow(filteredSongs, onNeedMoreSongs)

  const {
    visible: visibleArtists,
    onNearEnd: onArtistsNearEnd,
  } = useDiscoverCarouselWindow(artists, onNeedMoreArtists)

  const toggleOrPlayMoment = useCallback((moment: LyricMoment) => {
    const key = momentPlayingKey(moment)
    if (playingKey === key) {
      togglePlayPause()
      return
    }
    if (playingRef.current) return
    playingRef.current = true
    window.setTimeout(() => { playingRef.current = false }, 80)
    playLyricMomentPool(moment, filteredMoments)
  }, [filteredMoments, playingKey])

  const playAllMoments = useCallback(() => {
    if (filteredMoments.length === 0) return
    playLyricMomentPool(filteredMoments[0], filteredMoments)
  }, [filteredMoments])

  const queueMoment = useCallback((moment: LyricMoment, mode: 'next' | 'add') => {
    if (!requireAuth()) return
    queueLyricMoment(moment, mode)
  }, [requireAuth])

  const onPtrRefresh = async () => {
    momentsStableKeyRef.current = null
    const [, , latest] = await Promise.all([
      refetch(),
      refetchMoments(),
      reloadPosts(),
      refetchNotifications(),
      refetchMessages(),
    ])
    applyImmediate(latest)
  }

  return (
    <PullToRefresh onRefreshingChange={setPtrBusy} onRefresh={onPtrRefresh}>
      <div className="discover-home-page" data-discover-home style={{ minHeight: '100vh', background: 'var(--bg)', overflowX: 'hidden', maxWidth: '100vw' }}>
        <style>{`
          .discover-home-page {
            --discover-home-pad-x: 16px;
            --discover-home-header-gap: 20px;
            box-sizing: border-box;
            padding-top: calc(var(--nav-height, 72px) + var(--discover-home-header-gap));
            padding-left: var(--discover-home-pad-x);
            padding-right: var(--discover-home-pad-x);
            padding-bottom: calc(var(--margo-page-padding-bottom, 96px) + 16px);
          }
          @media (min-width: 600px) {
            .discover-home-page {
              --discover-home-pad-x: 28px;
              --discover-home-header-gap: 28px;
            }
          }
          @media (min-width: 1024px) {
            .discover-home-page { --discover-home-pad-x: 48px; }
          }
          @media (min-width: 1440px) {
            .discover-home-page {
              --discover-home-pad-x: 64px;
              --discover-home-header-gap: 40px;
            }
          }
          .discover-home-inner {
            width: 100%;
            max-width: 100%;
            margin: 0 auto;
            box-sizing: border-box;
            min-width: 0;
            overflow-x: clip;
          }
          .discover-hscroll-outer {
            max-width: 100%;
            min-width: 0;
            overflow-x: clip;
          }
          .discover-hscroll {
            align-items: stretch;
          }
          .discover-home-moment-card,
          .discover-home-resonance-card {
            min-height: 168px;
          }
          .discover-home-moment-card {
            width: 150px;
          }
          @media (min-width: 1024px) {
            .discover-home-moment-card { width: 236px; }
          }
          .discover-home-resonance-card {
            width: 210px;
          }
          @media (min-width: 1024px) {
            .discover-home-resonance-card { width: 300px; }
          }
          .discover-home-song-tile { width: 104px; }
          @media (min-width: 1024px) {
            .discover-home-song-tile { width: 150px; }
          }
          .discover-home-artist-tile { width: 64px; }
          @media (min-width: 1024px) {
            .discover-home-artist-tile { width: 84px; }
          }
          .discover-home-skeleton {
            background: var(--surface);
            border: 1px solid var(--border);
            animation: discoverHomePulse 1.4s ease-in-out infinite;
          }
          @keyframes discoverHomePulse {
            0%, 100% { opacity: 0.35; }
            50% { opacity: 0.7; }
          }
        `}</style>

        {!ptrBusy && pendingCount > 0 && (
          <NewItemsPill count={pendingCount} onReveal={flushPending} noun="new lyrics" />
        )}

        {preview && (
          <SongPreviewSheet song={preview} onClose={() => setPreview(null)} />
        )}

        <DiscoverVibeFilterRow
          selected={selectedVibe}
          onSelect={setSelectedVibe}
          mobileSearchInPill={isMobileViewport === true}
        />

        <div className="discover-home-inner">
          <SectionBlock
            reserveHeight={220}
            loading={momentsLoading && allMoments.length === 0}
            hidden={!momentsLoading && filteredMoments.length === 0}
            skeleton={(
              <>
                <DiscoverSectionHeader
                  title="Moments"
                  viewMoreHref="/discover/moments"
                  trailing={<DiscoverPlayAllButton disabled onClick={() => {}} />}
                />
                <MomentRowSkeleton />
              </>
            )}
          >
            <DiscoverSectionHeader
              title="Moments"
              viewMoreHref="/discover/moments"
              trailing={(
                <DiscoverPlayAllButton
                  disabled={filteredMoments.length === 0}
                  onClick={playAllMoments}
                />
              )}
            />
            <DiscoverHorizontalScrollRow onNearEnd={onMomentsNearEnd} nearEndTiles={nearEndTiles}>
              {visibleMoments.map(moment => {
                const key = momentPlayingKey(moment)
                return (
                  <LyricMomentCard
                    key={`${moment.songId}_${moment.lineId}_${moment.start}`}
                    moment={moment}
                    variant="discover"
                    isPlaying={playingKey === key}
                    isBuffering={bufferingKey === key}
                    onClick={() => toggleOrPlayMoment(moment)}
                    onPlay={(e) => { e.stopPropagation(); toggleOrPlayMoment(moment) }}
                    onSelectVibe={setSelectedVibe}
                    onPlayNext={() => queueMoment(moment, 'next')}
                    onAddQueue={() => queueMoment(moment, 'add')}
                  />
                )
              })}
            </DiscoverHorizontalScrollRow>
          </SectionBlock>

          <SectionBlock
            reserveHeight={180}
            loading={songsLoading && songs.length === 0}
            hidden={!songsLoading && filteredSongs.length === 0}
            skeleton={(
              <>
                <DiscoverSectionHeader title="Songs" viewMoreHref="/discover/songs" />
                <TileRowSkeleton />
              </>
            )}
          >
            <DiscoverSectionHeader title="Songs" viewMoreHref="/discover/songs" />
            <DiscoverHorizontalScrollRow onNearEnd={onSongsNearEnd} nearEndTiles={DISCOVER_HOME_NEAR_END_TILES}>
              {visibleSongs.map(song => (
                <DiscoverHomeSongTile key={song.id} song={song} onSelect={() => setPreview(song)} />
              ))}
            </DiscoverHorizontalScrollRow>
          </SectionBlock>

          <SectionBlock
            reserveHeight={120}
            loading={artistsLoading && artists.length === 0}
            hidden={!artistsLoading && artists.length === 0}
            skeleton={(
              <>
                <DiscoverSectionHeader title="Artists" viewMoreHref="/artists" />
                <TileRowSkeleton count={5} />
              </>
            )}
          >
            <DiscoverSectionHeader title="Artists" viewMoreHref="/artists" />
            <DiscoverHorizontalScrollRow onNearEnd={onArtistsNearEnd} nearEndTiles={DISCOVER_HOME_NEAR_END_TILES}>
              {visibleArtists.map(artist => (
                <DiscoverHomeArtistTile
                  key={artist.id}
                  username={artist.username}
                  displayName={artist.displayName}
                  avatarUrl={artist.avatarUrl}
                />
              ))}
            </DiscoverHorizontalScrollRow>
          </SectionBlock>

          <ResonanceDiscoverSection
            posts={resonancePosts}
            songs={songs}
            loading={resonanceLoading}
            onSelectVibe={setSelectedVibe}
            onNearEnd={resonanceHasMore ? loadMoreResonance : undefined}
            requireAuth={requireAuth}
          />
        </div>
      </div>
    </PullToRefresh>
  )
}

function ResonanceDiscoverSection({
  posts,
  songs,
  loading,
  onSelectVibe,
  onNearEnd,
  requireAuth,
}: {
  posts: Post[]
  songs: Song[]
  loading: boolean
  onSelectVibe: (v: string) => void
  onNearEnd?: () => void
  requireAuth: () => boolean
}) {
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [bufferingId, setBufferingId] = useState<string | null>(null)
  const songsById = useMemo(() => new Map(songs.map(s => [s.id, s])), [songs])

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

  if (!loading && posts.length === 0) return null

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

  return (
    <SectionBlock
      reserveHeight={220}
      loading={loading}
      skeleton={(
        <>
          <DiscoverSectionHeader title="Resonance" viewMoreHref="/discover/resonance" />
          <MomentRowSkeleton />
        </>
      )}
    >
      <DiscoverSectionHeader title="Resonance" viewMoreHref="/discover/resonance" />
      <DiscoverHorizontalScrollRow onNearEnd={onNearEnd}>
        {posts.map(post => (
          <ResonanceCard
            key={post.id}
            post={post}
            variant="discover"
            isPlaying={playingId === post.id}
            isBuffering={bufferingId === post.id}
            onPlay={(e) => playPost(post, e)}
            onSelectVibe={onSelectVibe}
            onPlayNext={() => queuePost(post, 'next')}
            onAddQueue={() => queuePost(post, 'add')}
          />
        ))}
      </DiscoverHorizontalScrollRow>
    </SectionBlock>
  )
}
