'use client'
import { toast } from 'sonner'
import { CloseIcon } from '@/components/icons'
import {
  Suspense,
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useCallback,
  memo,
  type ComponentProps,
} from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { usePosts } from '@/hooks/usePosts'
import type { Post } from '@/hooks/usePosts'
import { CardExportModal } from '@/components/card-export-modal'
import { resolveMargoMomentFromPost } from '@/lib/moment'
import { isNotificationAllowed } from '@/lib/notification-prefs'
import Link from 'next/link'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { createClient } from '@/lib/supabase/client'
import { useIdentity } from '@/hooks/useIdentity'
import { useNotifications } from '@/hooks/useNotifications'
import { useMessaging } from '@/hooks/useMessaging'
import { PullToRefresh } from '@/components/pull-to-refresh'
import { FeedLiveUpdatePill } from '@/components/feed-live-update-pill'
import { useLiveUpdatePillQueue } from '@/hooks/useLiveUpdatePillQueue'
import { highlightNewItems } from '@/lib/live-updates/highlight'
import { useNewItemsBuffer } from '@/hooks/useNewItemsBuffer'
import { useContentUpdates } from '@/hooks/useContentUpdates'
import { PostCard, normalizeEmotion } from '@/components/post-card'
import { FeedPostEvictProvider } from '@/components/feed-post-evict-context'
import { ReplayAttribution } from '@/components/replay-attribution'
import { useRecentReplays } from '@/hooks/useRecentReplays'
import { usePostReplays } from '@/hooks/usePostReplays'
import { usePrimaryTab, restoreActivePrimaryScroll } from '@/components/primary-tab-shell'
import { FeedPostSkeletonList } from '@/components/margo-skeletons'
import { useDeferredSkeleton } from '@/hooks/useDeferredSkeleton'
import {
  useFeedMemories,
  useFeedMemoriesGrid,
} from '@/hooks/useFeedMemories'
import { feedMemoriesUserKey } from '@/lib/feed-memories-feed-client'
import { MemoryFeedGridTile } from '@/components/memory-feed-grid-tile'
import { FeedMemoriesAuthorFilter } from '@/components/feed-memories-author-filter'
import { fetchMemoriesByUsernamePage } from '@/lib/feed-memories-by-author'
import type { MemoryPublic } from '@/lib/memory/types'
import { FeedMemoriesGridSkeleton } from '@/components/margo-skeletons'
import { buildFeedLyricsRows, type FeedLyricsPeopleSlot, type FeedLyricsPostRow, type FeedLyricsRow } from '@/lib/feed-lyrics-mix'
import { buildFeedPeoplePool } from '@/lib/feed-people-pool'
import { FeedMemoriesRow } from '@/components/feed-memories-row'
import { FeedMemoriesRowSkeleton } from '@/components/feed-memories-row-skeleton'
import { FeedMemoriesCreateBar } from '@/components/feed-memories-create-bar'
import { FeedEchoesSlimCard } from '@/components/feed-echoes-slim-card'
import { FeedEchoesSlimSkeleton } from '@/components/feed-echoes-slim-skeleton'
import { FeedShortsStripSkeleton } from '@/components/feed-shorts-strip-skeleton'
import { FeedEchoesTab } from '@/components/feed-echoes-tab'
import { FeedBlockShell } from '@/components/feed-block-shell'
import type { EchoFeedBlockSnapshot } from '@/lib/echoes/types'
import { memoryMatchesFilter, type MemoryFilterKind } from '@/lib/memory/memory-filter-kind'
import {
  applyFeedReturnHorizontals,
  readFeedReturnSnapshot,
  clearFeedReturnPending,
  shouldReapplyFeedReturn,
  shouldRestoreFeedSubTabSnapshot,
  persistFeedReturnBeforeLeave,
  writeFeedReturnSnapshot,
} from '@/lib/margo-feed-return'
import {
  isFeedContentSubTab,
  readFeedSubTabScroller,
  resetFeedSubTabScroll,
  restoreFeedSubTabScroll,
  scrollFeedSubTabTo,
  readFeedSubTabScrollY,
  captureFeedSubTabScroll,
} from '@/lib/feed-subtab-scroll'
import { writeScrollLive } from '@/lib/margo-scroll-live'
import { FeedPeopleStrip } from '@/components/feed-people-strip'
import { FeedPeopleStripSkeleton } from '@/components/feed-people-strip-skeleton'
import { FeedMemoryPromoCard } from '@/components/feed-memory-promo-card'
import { FeedShortsStrip } from '@/components/feed-shorts-strip'
import { localDayKey } from '@/lib/feed-memory-card'
import { feedPromoAnchorIndex } from '@/lib/feed-promo-planner'
import { armFeedStackLinkCapture } from '@/lib/feed-stack-capture'
import { readFeedStackPinned } from '@/lib/feed-stack-pin'
import { feedShortsStripTilesFromClips } from '@/lib/feed-shorts-strip-tiles'
import type { LyricMoment } from '@/lib/lyric-moments-board'
import { FeedOceanFooter } from '@/components/feed-ocean-footer'
import { feedRankIds, feedSortScore } from '@/lib/feed-rank'
import {
  mergeResonateRealtimeUpdate,
  resonateCountAfterDelta,
  resonateDeltaForToggle,
  resolveResonateAfterWrite,
  RESONATE_SETTLE_MS,
} from '@/lib/feed-resonate-optimistic'
import {
  captureFeedLyricsAnchorFromDom,
  isFeedLyricsSnapshotValid,
  loadFeedLyricsSnapshot,
  saveFeedLyricsSnapshot,
  scrollToFeedLyricsAnchor,
} from '@/lib/feed-lyrics-snapshot'
import {
  shouldApplySnapshotFeedCatchUp,
  shouldSyncBufferAfterSnapshotBoot,
} from '@/lib/feed-snapshot-buffer-sync'
import { FeedTabDebugPanel } from '@/components/feed-tab-debug-panel'
import {
  useFeedTopChromeHide,
  resetFeedTopChromeHide,
  syncFeedTopChromeFromScroll,
} from '@/hooks/useFeedTopChromeHide'
import { isFeedTabDebugEnabled, readNavigationType, readWasDiscarded } from '@/lib/feed-tab-debug'
import { useFeedWelcomeGatePending } from '@/components/post-auth-mount-gate'
import { StoryRing } from '@/components/stories/story-ring'
import { StoriesPortalDock } from '@/components/stories/stories-portal-dock'
import { useMargoMobileViewport } from '@/components/stories/stories-dock'
import { StoryFeedAuthorSync, StoryRingProvider } from '@/components/stories/story-ring-context'
import { FeedFilterLiveRegion, FeedVibeFilterBar } from '@/components/feed-vibe-filter-bar'
import { FeedContentTabBar } from '@/components/feed-content-tab-bar'
import { FeedShortsComingSoon } from '@/components/feed-shorts-coming-soon'
import { FeedShortsPager } from '@/components/feed-shorts-pager'
import { isFeedShortsComingSoon } from '@/lib/feed-shorts-enabled'
import { MargoPaneErrorBoundary } from '@/components/margo-pane-error-boundary'
import {
  applyFeedContentTab,
  feedUrlPinsContentTab,
  parseFeedContentTab,
  type FeedContentTab,
} from '@/lib/feed-content-tab'
import { feedListReady } from '@/lib/feed-list-ready'
import {
  shouldDeferMemoryPromoInsert,
  shouldIncludeMemoryPromoBlocks,
  shouldShowFeedSkeleton,
} from '@/lib/feed-lyrics-display-gate'
import { peekFeedPostsCache } from '@/lib/primary-tab-prefetch'
import { useFeedShortsClips } from '@/hooks/useFeedShortsClips'
import {
  E2E_SHORTS_FIXTURE_CLIPS,
  shouldUseE2eShortsFixture,
} from '@/lib/e2e-shorts-fixture'
import { shouldUseE2eFeedReturnFixture } from '@/lib/e2e-feed-return-fixture'
import { trackEvent } from '@/lib/analytics/track'
import { E2eFeedReturnFixture } from '@/components/e2e-feed-return-fixture'
import {
  parseFeedMixSurface,
  paintFeedMix,
  resolveFeedMixSurface,
  subscribeFeedContentTabPaint,
  paintFeedContentTab,
  stripFeedMixParams,
  subscribeFeedMixPaint,
  type FeedMixPaint,
} from '@/lib/feed-mix-nav'
import { FeedMixOverlay } from '@/components/feed-mix-overlay'
import { useRegisterNavBack } from '@/components/nav-back'

const supabase = createClient()

type FeedPostCardProps = ComponentProps<typeof PostCard>

function feedPostCardPropsEqual(a: FeedPostCardProps, b: FeedPostCardProps) {
  return (
    a.post.id === b.post.id
    && a.post === b.post
    && a.resonated === b.resonated
    && a.resonateCount === b.resonateCount
    && a.echoCount === b.echoCount
    && a.replayed === b.replayed
    && a.replayCount === b.replayCount
    && a.highlightShared === b.highlightShared
    && a.openLyricBack === b.openLyricBack
    && a.isNew === b.isNew
    && a.isTrending === b.isTrending
    && a.isTop === b.isTop
    && a.domId === b.domId
    && a.variant === b.variant
    && a.replayNote === b.replayNote
    && a.onResonate === b.onResonate
  )
}

const MemoFeedPostCard = memo(PostCard, feedPostCardPropsEqual)

// Soft-reload Feed-local Realtime payloads after pausing a hidden pane.
const FEED_STALE_MS = 60_000

export default function FeedPage() {
  return (
    <MargoPaneErrorBoundary surface="feed-pane">
      <Suspense fallback={null}>
        <FeedPageInner />
      </Suspense>
    </MargoPaneErrorBoundary>
  )
}

function FeedPageInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const highlightParam = searchParams.get('highlight')
  const openLbParam = searchParams.get('openLb') === '1'
  const [autoOpenLyricBackPostId, setAutoOpenLyricBackPostId] = useState<string | null>(null)
  const { isTabActive } = usePrimaryTab()
  const feedLive = isTabActive('feed')
  const isMobileViewport = useMargoMobileViewport()
  const {
    posts: livePosts,
    loading,
    reload,
    loadOlder,
    loadingOlder,
    hasMoreOlder,
    removePost,
  } = usePosts({ enabled: feedLive })
  const {
    items: posts,
    seeded,
    pendingCount,
    flushPending,
    flushPendingFeedLyrics,
    applyImmediate,
  } = useNewItemsBuffer(livePosts, { settleEmpty: !loading })
  const postsRef = useRef(posts)
  useEffect(() => { postsRef.current = posts }, [posts])
  const evictFeedPost = useCallback(
    (postId: string) => {
      removePost(postId)
      applyImmediate(livePosts.filter((p) => p.id !== postId))
    },
    [removePost, applyImmediate, livePosts],
  )
  const { songCount, artistCount, openSongs, openArtists } = useContentUpdates({
    enabled: feedLive,
  })
  const { replays: recentReplays } = useRecentReplays(80, { enabled: feedLive })
  const [ptrBusy, setPtrBusy] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReducedMotion(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])
  const { requireAuth } = useAuthGate()
  const { user, identity } = useIdentity()
  const livePill = useLiveUpdatePillQueue(
    {
      posts: pendingCount,
      artists: artistCount,
      songs: songCount,
      memories: 0,
    },
    feedLive && !ptrBusy && !!user?.id,
  )
  const [livePillScrollHidden, setLivePillScrollHidden] = useState(false)
  const hadSnapshotBootRef = useRef(
    typeof window !== 'undefined' && !!(loadFeedLyricsSnapshot()?.posts?.length),
  )
  const { refetch: refetchNotifications } = useNotifications()
  const { refetch: refetchMessages } = useMessaging()
  const [selectedSort, setSelectedSort] = useState('NEW')
  const [filterAnnouncement, setFilterAnnouncement] = useState('')
  const resonatedRef = useRef(new Set<string>())
  const [resonated, setResonated] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set()
    try {
      const saved = localStorage.getItem('margoResonated')
      return saved ? new Set(JSON.parse(saved)) : new Set()
    } catch { return new Set() }
  })
  useEffect(() => { resonatedRef.current = resonated }, [resonated])
  const {
    replayed,
    repost,
    undoRepost,
    quoteRepost,
    countFor,
    quoteFor,
    reconcile,
  } = usePostReplays(feedLive)
  const [postStats, setPostStats] = useState<Record<string, { views?: number; resonateCount?: number; echoCount?: number; replayCount?: number }>>({})
  const [exportPost, setExportPost] = useState<Post | null>(null)
  const [acceptedFollowIds, setAcceptedFollowIds] = useState<Set<string>>(new Set())
  const [followedFromStrip, setFollowedFromStrip] = useState<Set<string>>(new Set())
  const postStatsLoadedAtRef = useRef(0)
  const resonatesLoadedAtRef = useRef(0)
  const resonateWriteInflightRef = useRef(new Set<string>())
  const resonatePendingServerRef = useRef<Record<string, number>>({})
  const resonateDesiredRef = useRef(new Map<string, boolean>())
  const resonateProcessingRef = useRef(new Set<string>())
  const resonateOptimisticTargetRef = useRef<Record<string, number>>({})
  const resonateWroteAtRef = useRef<Record<string, number>>({})
  const highlightHandledRef = useRef<string | null>(null)
  const [sharedLabel, setSharedLabel] = useState(false)
  const [highlightPostId, setHighlightPostId] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id) {
      setAcceptedFollowIds(new Set())
      return
    }
    let active = true
    void supabase
      .from('follows')
      .select('followee_id')
      .eq('follower_id', user.id)
      .eq('status', 'accepted')
      .then(({ data, error }) => {
        if (!active || error) return
        setAcceptedFollowIds(new Set((data || []).map((r) => r.followee_id as string)))
      })
    return () => { active = false }
  }, [user?.id])

  const followingIds = useMemo(() => {
    const merged = new Set(acceptedFollowIds)
    followedFromStrip.forEach((id) => merged.add(id))
    return merged
  }, [acceptedFollowIds, followedFromStrip])

  useEffect(() => {
    if (!feedLive || posts.length === 0) return
    const serverCounts: Record<string, number | undefined> = {}
    setPostStats((prev) => {
      const map = { ...prev }
      for (const p of posts) {
        const inflight = resonateWriteInflightRef.current.has(p.id)
        const wroteAt = resonateWroteAtRef.current[p.id]
        const withinSettle = wroteAt != null && Date.now() - wroteAt < RESONATE_SETTLE_MS
        const keepOptimistic = inflight || withinSettle
        map[p.id] = {
          views: prev[p.id]?.views,
          resonateCount: keepOptimistic
            ? (prev[p.id]?.resonateCount ?? p.resonates ?? 0)
            : (p.resonates ?? prev[p.id]?.resonateCount ?? 0),
          echoCount: p.replies ?? prev[p.id]?.echoCount ?? 0,
          replayCount: p.replays ?? prev[p.id]?.replayCount ?? 0,
        }
        serverCounts[p.id] = map[p.id]?.replayCount
      }
      return map
    })
    reconcile(serverCounts)
    postStatsLoadedAtRef.current = Date.now()
  }, [feedLive, posts, reconcile])

  useEffect(() => {
    if (!feedLive) return

    let cancelled = false
    let channel: ReturnType<typeof supabase.channel> | null = null
    try {
      const next = supabase.channel(`feed-post-stats:${crypto.randomUUID()}`)
      next.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'post_stats' },
        (payload) => {
          if (cancelled) return
          const row = payload.new as {
            post_id?: string
            views?: number
            resonate_count?: number
            echo_count?: number
            replay_count?: number
          } | null
          const postId = row?.post_id
          if (!postId) return
          setPostStats((prev) => {
            const prior = prev[postId]
            const inflight = resonateWriteInflightRef.current.has(postId)
            const merged = mergeResonateRealtimeUpdate({
              priorResonateCount: prior?.resonateCount,
              serverResonateCount: row?.resonate_count,
              writeInflight: inflight,
              optimisticTarget: resonateOptimisticTargetRef.current[postId],
            })
            if (merged.pendingServer != null) {
              resonatePendingServerRef.current[postId] = merged.pendingServer
            }
            const nextStats = {
              views: row?.views ?? prior?.views,
              resonateCount: merged.resonateCount,
              echoCount: row?.echo_count ?? prior?.echoCount,
              replayCount: row?.replay_count ?? prior?.replayCount,
            }
            reconcile({ [postId]: nextStats.replayCount })
            return { ...prev, [postId]: nextStats }
          })
        },
      )
      next.subscribe()
      channel = next
    } catch (err) {
      console.error('feed-post-stats realtime failed', err)
    }

    return () => {
      cancelled = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [feedLive, reconcile])

  useEffect(() => {
    if (!feedLive || !user?.id) return
    const myId = user.id
    let cancelled = false
    async function loadMyResonates() {
      const { data, error } = await supabase
        .from('post_resonates')
        .select('post_id')
        .eq('actor_id', myId)
      if (cancelled) return
      if (error) { console.error('Failed to load resonates:', error); return }
      const mine = new Set((data || []).map(r => r.post_id))
      setResonated(mine)
      try { localStorage.setItem('margoResonated', JSON.stringify([...mine])) } catch {}
      resonatesLoadedAtRef.current = Date.now()
    }
    const neverLoaded = resonatesLoadedAtRef.current === 0
    const stale = Date.now() - resonatesLoadedAtRef.current > FEED_STALE_MS
    if (neverLoaded || stale) loadMyResonates()

    let channel: ReturnType<typeof supabase.channel> | null = null
    try {
      const next = supabase.channel(`feed-my-resonates:${crypto.randomUUID()}`)
      next.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'post_resonates', filter: `actor_id=eq.${myId}` },
        (payload) => {
          if (cancelled) return
          const postId =
            (payload.new as { post_id?: string } | null)?.post_id
            ?? (payload.old as { post_id?: string } | null)?.post_id
          if (!postId) return
          if (resonateWriteInflightRef.current.has(postId)) return
          setResonated((prev) => {
            const next = new Set(prev)
            if (payload.eventType === 'INSERT') next.add(postId)
            else if (payload.eventType === 'DELETE') next.delete(postId)
            try { localStorage.setItem('margoResonated', JSON.stringify([...next])) } catch {}
            return next
          })
        },
      )
      next.subscribe()
      channel = next
    } catch (err) {
      console.error('feed-my-resonates realtime failed', err)
    }

    return () => {
      cancelled = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [feedLive, user?.id])

  // Feed rank: New = recency only. Trending/Top need mixed costly
  // actions (resonates, lyric-backs, replays) — views never unlock a
  // badge. See lib/feed-rank.ts.
  const { newIds, trendingIds, topIds } = useMemo(
    () => feedRankIds(posts, postStats),
    [posts, postStats],
  )

  const feedContentTab = useMemo(
    () => parseFeedContentTab(searchParams.get('tab')),
    [searchParams],
  )

  useLayoutEffect(() => {
    paintFeedContentTab(feedContentTab)
  }, [feedContentTab])

  useEffect(() => {
    if (!feedLive) return
    const sector = readFeedSubTabScroller(feedContentTab)
    if (!sector) return
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        captureFeedSubTabScroll(feedContentTab)
        const y = readFeedSubTabScrollY(feedContentTab)
        writeScrollLive(`feed:subtab:${feedContentTab}`, { y })
        writeFeedReturnSnapshot({ y, tab: feedContentTab })
      })
    }
    sector.addEventListener('scroll', onScroll, { passive: true })
    return () => sector.removeEventListener('scroll', onScroll)
  }, [feedLive, feedContentTab])
  const [paintedFeedContentTab, setPaintedFeedContentTab] = useState<FeedContentTab | null>(null)
  const uiFeedContentTab = paintedFeedContentTab ?? feedContentTab
  useFeedTopChromeHide(
    feedLive ? uiFeedContentTab : null,
    feedLive && isMobileViewport === true,
  )
  useEffect(() => {
    if (!feedLive || isMobileViewport !== true) return
    document.documentElement.setAttribute('data-margo-chrome-search-in-pill', 'feed')
    return () => document.documentElement.removeAttribute('data-margo-chrome-search-in-pill')
  }, [feedLive, isMobileViewport])
  useEffect(() => {
    if (!feedLive) return
    resetFeedTopChromeHide()
    setLivePillScrollHidden(false)
  }, [uiFeedContentTab, feedLive])
  useEffect(() => {
    if (livePill.active) setLivePillScrollHidden(false)
  }, [livePill.active?.kind, livePill.active?.count])
  useEffect(() => {
    if (!hadSnapshotBootRef.current || loading) return
    const snap = loadFeedLyricsSnapshot()
    const snapIds = snap?.posts?.map((p) => p.id) ?? []
    if (
      shouldApplySnapshotFeedCatchUp({
        snapshotPostIds: snapIds,
        livePostIds: livePosts.map((p) => p.id),
      })
    ) {
      hadSnapshotBootRef.current = false
      applyImmediate(livePosts)
      return
    }
    const root = readFeedSubTabScroller('lyrics')
    const scrollTopPx = root?.scrollTop ?? 0
    if (!shouldSyncBufferAfterSnapshotBoot({
      hadSnapshotPosts: hadSnapshotBootRef.current,
      loading,
      scrollTopPx,
    })) {
      return
    }
    hadSnapshotBootRef.current = false
    applyImmediate(livePosts)
  }, [loading, livePosts, applyImmediate])
  useEffect(() => {
    if (!feedLive || !livePill.active) return
    const scroller = readFeedSubTabScroller('lyrics')
    if (!scroller) return
    let moved = false
    const onScroll = () => {
      const y = scroller.scrollTop
      if (y > 40) moved = true
      if (moved && y < 12) {
        setLivePillScrollHidden(true)
        livePill.dismissActive()
      }
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [feedLive, livePill.active, livePill.dismissActive])
  useEffect(() => {
    if (paintedFeedContentTab === feedContentTab) {
      setPaintedFeedContentTab(null)
    }
  }, [feedContentTab, paintedFeedContentTab])

  const mountedSectorsRef = useRef<Set<FeedContentTab>>(new Set([feedContentTab]))
  const [, setMountedSectorsEpoch] = useState(0)
  const ensureSectorMounted = useCallback((tab: FeedContentTab) => {
    if (mountedSectorsRef.current.has(tab)) return
    mountedSectorsRef.current.add(tab)
    setMountedSectorsEpoch((n) => n + 1)
  }, [])
  const sectorMounted = useCallback((tab: FeedContentTab) => mountedSectorsRef.current.has(tab), [])
  const sectorShown = useCallback(
    (tab: FeedContentTab) => uiFeedContentTab === tab || sectorMounted(tab),
    [uiFeedContentTab, sectorMounted],
  )
  const paintFeedSubTab = useCallback(
    (tab: FeedContentTab) => {
      ensureSectorMounted(tab)
      setPaintedFeedContentTab(tab)
    },
    [ensureSectorMounted],
  )

  useEffect(() => {
    return subscribeFeedContentTabPaint((tab) => {
      if (!tab) return
      ensureSectorMounted(tab)
      setPaintedFeedContentTab(tab)
    })
  }, [ensureSectorMounted])

  const selectedVibe = useMemo(() => {
    const raw = searchParams.get('vibe')?.trim()
    if (!raw) return 'ALL'
    return normalizeEmotion(raw)
  }, [searchParams])

  const {
    clips: shortsClips,
    dailyPool: shortsDailyPool,
    loading: shortsLoading,
    meetsMinimum: shortsMeetsMinimum,
  } = useFeedShortsClips({
    enabled: feedLive && sectorShown('shorts') && !isFeedShortsComingSoon(),
  })

  const e2eShortsFixture =
    searchParams.get('e2eShorts') === '1' ||
    (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('e2eShorts') === '1')
  const e2eFeedReturnFixture =
    searchParams.get('e2eFeedReturn') === '1' ||
    (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('e2eFeedReturn') === '1')

  const resolvedShortsClips = isFeedShortsComingSoon()
    ? []
    : e2eShortsFixture
      ? E2E_SHORTS_FIXTURE_CLIPS
      : shortsClips
  const resolvedShortsDailyPool = isFeedShortsComingSoon()
    ? []
    : e2eShortsFixture
      ? E2E_SHORTS_FIXTURE_CLIPS
      : shortsDailyPool
  const resolvedShortsLoading = isFeedShortsComingSoon() ? false : e2eShortsFixture ? false : shortsLoading
  const resolvedShortsMeetsMinimum = isFeedShortsComingSoon()
    ? false
    : e2eShortsFixture || shortsMeetsMinimum

  const matchesFeedFilters = (p: Post) => {
    const norm = normalizeEmotion(p.emotion || '')
    return selectedVibe === 'ALL' || norm === selectedVibe
  }

  type FeedItem =
    | { kind: 'post'; key: string; post: Post; sortAt: number }
    | {
        kind: 'replay'
        key: string
        post: Post
        sortAt: number
        quoteText: string | null
        replayerUsername: string | null
        replayerDisplayName: string | null
        replayerAvatarUrl: string | null
      }

  const feedItems = useMemo((): FeedItem[] => {
    const originals: FeedItem[] = posts
      .filter(matchesFeedFilters)
      .map(p => ({
        kind: 'post' as const,
        key: `p-${p.id}`,
        post: p,
        sortAt: p.timestamp || 0,
      }))

    // Interleave recent reposts from anyone (global discovery). Originals
    // still come from usePosts; this only injects attribution wrappers.
    const replayItems: FeedItem[] = recentReplays
      .filter(r => matchesFeedFilters(r.post))
      .map(r => ({
        kind: 'replay' as const,
        key: `r-${r.id}`,
        post: r.post,
        sortAt: r.createdAt,
        quoteText: r.quoteText,
        replayerUsername: r.replayerUsername,
        replayerDisplayName: r.replayerDisplayName,
        replayerAvatarUrl: r.replayerAvatarUrl,
      }))

    const merged = [...originals, ...replayItems]
    if (selectedSort === 'NEW') {
      merged.sort((a, b) => b.sortAt - a.sortAt)
    } else {
      merged.sort((a, b) => feedSortScore(b.post, selectedSort, postStats) - feedSortScore(a.post, selectedSort, postStats))
    }
    return merged
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts, recentReplays, selectedVibe, selectedSort, postStats])

  const lyricPostRows = useMemo((): FeedLyricsPostRow[] => {
    return feedItems
      .filter((item) => item.kind === 'post' || item.kind === 'replay')
      .map((item) => {
        if (item.kind === 'replay') {
          return {
            kind: 'post' as const,
            key: item.key,
            post: item.post,
            sortAt: item.sortAt,
            isReplay: true,
            quoteText: item.quoteText,
            replayerUsername: item.replayerUsername,
            replayerDisplayName: item.replayerDisplayName,
            replayerAvatarUrl: item.replayerAvatarUrl,
          }
        }
        return {
          kind: 'post' as const,
          key: item.key,
          post: item.post,
          sortAt: item.sortAt,
          isReplay: false,
        }
      })
  }, [feedItems])

  const [peopleSuggestions, setPeopleSuggestions] = useState<FeedLyricsPeopleSlot[]>([])
  const [peopleSuggestionsLoading, setPeopleSuggestionsLoading] = useState(false)

  useEffect(() => {
    if (!user?.id || !feedLive) {
      setPeopleSuggestions([])
      setPeopleSuggestionsLoading(false)
      return
    }
    let active = true
    setPeopleSuggestionsLoading(true)
    void (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, deactivated_at')
        .is('deactivated_at', null)
        .neq('id', user.id)
        .order('created_at', { ascending: false })
        .limit(32)
      if (!active) return
      if (!error) {
        setPeopleSuggestions(
          (data || [])
            .filter((row) => row.username)
            .map((row) => ({
              id: row.id as string,
              username: row.username as string,
              displayName: (row.display_name as string) || (row.username as string),
              avatarUrl: (row.avatar_url as string) || null,
            })),
        )
      }
      setPeopleSuggestionsLoading(false)
    })()
    return () => { active = false }
  }, [user?.id, feedLive])

  const peoplePool = useMemo((): FeedLyricsPeopleSlot[] => {
    const fromPosts: FeedLyricsPeopleSlot[] = []
    const myId = user?.id
    for (const p of posts) {
      const id = p.authorUid
      if (!id || !p.username) continue
      fromPosts.push({
        id,
        username: p.username,
        displayName: p.authorDisplayName || p.username,
        avatarUrl: p.authorAvatarUrl || null,
      })
    }
    return buildFeedPeoplePool({
      fromPosts,
      suggestions: peopleSuggestions,
      myId,
      followingIds,
    })
  }, [posts, user?.id, followingIds, peopleSuggestions])

  const memoriesUserKey = feedMemoriesUserKey(user?.id)
  const { memories: feedMemories, loading: feedMemoriesLoading } = useFeedMemories(
    feedLive && sectorShown('lyrics'),
    user?.id,
  )
  const {
    memories: feedGridMemories,
    loading: feedGridLoading,
    loadingMore: feedGridLoadingMore,
    hasMore: feedGridHasMore,
    loadMore: loadMoreFeedMemories,
    error: feedGridError,
    retry: retryFeedGridMemories,
    showSkeleton: feedGridShowSkeleton,
    showEmpty: feedGridShowEmpty,
  } = useFeedMemoriesGrid(feedLive && sectorShown('memories'), user?.id)
  const feedMemoriesSentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (uiFeedContentTab !== 'memories' || !feedLive) return
    const el = feedMemoriesSentinelRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMoreFeedMemories()
      },
      { rootMargin: '320px 0px', threshold: 0 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [uiFeedContentTab, feedLive, loadMoreFeedMemories, feedGridMemories.length])

  const [ownMemoryCount, setOwnMemoryCount] = useState<number | null>(null)
  const [echoesBlock, setEchoesBlock] = useState<EchoFeedBlockSnapshot | null>(null)
  const [echoesBlockReady, setEchoesBlockReady] = useState(false)

  useEffect(() => {
    if (!feedLive) {
      setEchoesBlock(null)
      setEchoesBlockReady(false)
      return
    }
    let active = true
    setEchoesBlockReady(false)
    void fetch('/api/echoes/feed-block')
      .then((r) => r.json())
      .then((data: { block?: EchoFeedBlockSnapshot | null }) => {
        if (!active) return
        setEchoesBlock(data.block ?? null)
      })
      .catch(() => {
        if (active) setEchoesBlock(null)
      })
      .finally(() => {
        if (active) setEchoesBlockReady(true)
      })
    return () => { active = false }
  }, [feedLive])

  const echoesBlockPending = feedLive && !echoesBlockReady
  const shortsStripPending =
    !isFeedShortsComingSoon() && feedLive && resolvedShortsLoading && !resolvedShortsMeetsMinimum
  const memoriesRowPending =
    feedLive && sectorShown('lyrics') && feedMemoriesLoading && feedMemories.length === 0
  const peopleStripPending =
    !!user?.id && feedLive && peopleSuggestionsLoading && peoplePool.length === 0

  useEffect(() => {
    if (!user?.id) {
      setOwnMemoryCount(null)
      return
    }
    let active = true
    void supabase
      .from('memories')
      .select('id', { count: 'exact', head: true })
      .eq('owner_profile_id', user.id)
      .is('content_removed_at', null)
      .then((countRes) => {
        if (!active) return
        setOwnMemoryCount(countRes.error ? 0 : (countRes.count ?? 0))
      })
    return () => { active = false }
  }, [user?.id, supabase])

  const promoAnchor = useMemo(
    () => feedPromoAnchorIndex(user?.id ?? null, localDayKey(), !!user?.id),
    [user?.id],
  )

  const shortsStripTiles = useMemo(
    () => feedShortsStripTilesFromClips(resolvedShortsClips as LyricMoment[]),
    [resolvedShortsClips],
  )

  const [memoryKindFilter, setMemoryKindFilter] = useState<MemoryFilterKind>('all')
  const memoriesByAuthor = (searchParams.get('by') || '').trim().toLowerCase()
  const [authorMemories, setAuthorMemories] = useState<MemoryPublic[]>([])
  const [authorMemoriesLoading, setAuthorMemoriesLoading] = useState(false)
  const [authorMemoriesLoadingMore, setAuthorMemoriesLoadingMore] = useState(false)
  const [authorHasMore, setAuthorHasMore] = useState(false)
  const authorCursorRef = useRef<string | null>(null)

  useEffect(() => {
    if (!memoriesByAuthor) {
      setAuthorMemories([])
      setAuthorMemoriesLoading(false)
      setAuthorHasMore(false)
      authorCursorRef.current = null
      return
    }
    let cancelled = false
    setAuthorMemoriesLoading(true)
    authorCursorRef.current = null
    void fetchMemoriesByUsernamePage(memoriesByAuthor, null).then((page) => {
      if (cancelled) return
      setAuthorMemories(page.memories)
      setAuthorHasMore(page.hasMore)
      authorCursorRef.current = page.nextCursor
      setAuthorMemoriesLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [memoriesByAuthor])

  const loadMoreAuthorMemories = useCallback(() => {
    if (!memoriesByAuthor || authorMemoriesLoadingMore || !authorHasMore || !authorCursorRef.current) return
    setAuthorMemoriesLoadingMore(true)
    const cursor = authorCursorRef.current
    void fetchMemoriesByUsernamePage(memoriesByAuthor, cursor).then((page) => {
      setAuthorMemories((prev) => [...prev, ...page.memories])
      setAuthorHasMore(page.hasMore)
      authorCursorRef.current = page.nextCursor
      setAuthorMemoriesLoadingMore(false)
    })
  }, [memoriesByAuthor, authorHasMore, authorMemoriesLoadingMore])

  const memoriesForGrid = memoriesByAuthor ? authorMemories : feedGridMemories
  const feedGridMemoriesByKind = useMemo(
    () => memoriesForGrid.filter((m) => memoryMatchesFilter(m, memoryKindFilter)),
    [memoriesForGrid, memoryKindFilter],
  )

  const openMemoryId = searchParams.get('openMemory')?.trim() || ''
  useEffect(() => {
    if (feedContentTab !== 'memories' || !openMemoryId) return
    const frame = window.requestAnimationFrame(() => {
      const el = document.querySelector(`[data-margo-memory-tile="${CSS.escape(openMemoryId)}"]`)
      if (!(el instanceof HTMLElement)) return
      el.scrollIntoView({ block: 'center', inline: 'nearest' })
      el.classList.add('margo-live-new-shine')
    })
    return () => window.cancelAnimationFrame(frame)
  }, [feedContentTab, openMemoryId, feedGridMemories.length])

  const shortsAtParam = searchParams.get('shortsAt')
  const shortsInitialIndex = (() => {
    const n = Number(shortsAtParam)
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
  })()

  const notifyResonate = useCallback(async (post: Post) => {
    if (!user?.id) return
    if (!post.authorUid || post.authorUid === user.id) return
    try {
      if (!(await isNotificationAllowed(supabase, post.authorUid, 'resonate'))) return
      const { error } = await supabase.from('notifications').insert({
        recipient_id: post.authorUid,
        actor_id: user.id,
        type: 'resonate',
        post_id: post.id,
      })
      if (error) console.error('Failed to insert resonate notification:', error)
    } catch (err) {
      console.error('Failed to insert resonate notification:', err)
    }
  }, [user?.id])

  const applyPendingServerResonate = useCallback((postId: string) => {
    const pending = resonatePendingServerRef.current[postId]
    if (pending === undefined) return
    delete resonatePendingServerRef.current[postId]
    const wroteAt = resonateWroteAtRef.current[postId] ?? Date.now()
    setPostStats((prev) => {
      const optimistic = prev[postId]?.resonateCount
      const resolved = resolveResonateAfterWrite({
        optimistic,
        pendingServer: pending,
        optimisticTarget: resonateOptimisticTargetRef.current[postId],
        wroteAt,
      })
      return {
        ...prev,
        [postId]: {
          ...prev[postId],
          resonateCount: resolved,
        },
      }
    })
  }, [])

  const ensureResonateSynced = useCallback(async (postId: string) => {
    if (!user?.id) return
    if (resonateProcessingRef.current.has(postId)) return
    resonateProcessingRef.current.add(postId)
    const myId = user.id
    try {
      for (;;) {
        const desired = resonateDesiredRef.current.get(postId)
        if (desired === undefined) break
        const has = resonatedRef.current.has(postId)
        if (has === desired) {
          resonateDesiredRef.current.delete(postId)
          break
        }
        resonateWriteInflightRef.current.add(postId)
        try {
          if (desired) {
            const { error } = await supabase.from('post_resonates').insert({ post_id: postId, actor_id: myId })
            if (error) throw error
            const post = postsRef.current.find((p) => p.id === postId)
            if (post) void notifyResonate(post)
            trackEvent('resonate', {
              target_type: 'post',
              post_id: postId,
              source: 'feed_lyrics',
            })
          } else {
            const { error } = await supabase
              .from('post_resonates')
              .delete()
              .eq('post_id', postId)
              .eq('actor_id', myId)
            if (error) throw error
          }
          setResonated((prev) => {
            const next = new Set(prev)
            if (desired) next.add(postId)
            else next.delete(postId)
            try { localStorage.setItem('margoResonated', JSON.stringify([...next])) } catch {}
            return next
          })
        } catch {
          const revertDelta = desired ? -1 : 1
          setResonated((prev) => {
            const next = new Set(prev)
            if (desired) next.delete(postId)
            else next.add(postId)
            try { localStorage.setItem('margoResonated', JSON.stringify([...next])) } catch {}
            return next
          })
          setPostStats((prev) => {
            const cur = prev[postId]?.resonateCount ?? postsRef.current.find((p) => p.id === postId)?.resonates ?? 0
            return {
              ...prev,
              [postId]: {
                ...prev[postId],
                resonateCount: resonateCountAfterDelta(cur, revertDelta),
              },
            }
          })
          resonateDesiredRef.current.delete(postId)
          toast.error('Couldn’t update resonate. Try again.')
          break
        } finally {
          resonateWriteInflightRef.current.delete(postId)
          applyPendingServerResonate(postId)
        }
      }
    } finally {
      resonateProcessingRef.current.delete(postId)
      if (resonateDesiredRef.current.has(postId)) {
        void ensureResonateSynced(postId)
      }
    }
  }, [applyPendingServerResonate, notifyResonate, user?.id])

  const toggleResonate = useCallback((postId: string) => {
    if (!requireAuth()) return
    if (!user?.id) return
    const already = resonatedRef.current.has(postId)
    const want = !already
    const delta = resonateDeltaForToggle(already)
    resonateDesiredRef.current.set(postId, want)
    setResonated((prev) => {
      const next = new Set(prev)
      if (want) next.add(postId)
      else next.delete(postId)
      try { localStorage.setItem('margoResonated', JSON.stringify([...next])) } catch {}
      return next
    })
    setPostStats((prev) => {
      const base = prev[postId]?.resonateCount
        ?? postsRef.current.find((p) => p.id === postId)?.resonates
        ?? 0
      const nextCount = resonateCountAfterDelta(base, delta)
      resonateOptimisticTargetRef.current[postId] = nextCount
      resonateWroteAtRef.current[postId] = Date.now()
      return {
        ...prev,
        [postId]: {
          ...prev[postId],
          resonateCount: nextCount,
        },
      }
    })
    void ensureResonateSynced(postId)
  }, [ensureResonateSynced, requireAuth, user?.id])

  const replayBase = (id: string, fallback = 0) =>
    countFor(id, postStats[id]?.replayCount, fallback)

  const handleExport = (post: Post) => {
    if (!requireAuth()) return
    setExportPost(post)
  }

  const handleFeedContentTab = (tab: 'lyrics' | 'memories' | 'shorts' | 'echoes') => {
    resetFeedTopChromeHide()
    clearFeedReturnPending()
    setPaintedFeedContentTab(tab)
    ensureSectorMounted(tab)
    if (tab !== feedContentTab) {
      persistFeedReturnBeforeLeave(feedContentTab)
      if (feedContentTab === 'lyrics' && isFeedContentSubTab(tab)) {
        resetFeedSubTabScroll(tab)
      }
    }
    paintFeedMix(null)
    const params = stripFeedMixParams(applyFeedContentTab(new URLSearchParams(searchParams.toString()), tab))
    const qs = params.toString()
    if (qs === searchParams.toString()) return
    router.push(qs ? `/feed?${qs}` : '/feed', { scroll: false })
  }

  const mixFromUrl = useMemo(() => parseFeedMixSurface(searchParams), [searchParams])
  const [paintedMix, setPaintedMix] = useState<FeedMixPaint>(undefined)
  useEffect(() => subscribeFeedMixPaint(setPaintedMix), [])
  useEffect(() => {
    const onPop = () => {
      paintFeedMix(parseFeedMixSurface(new URLSearchParams(window.location.search)))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const mixSurfaceRaw = resolveFeedMixSurface(mixFromUrl, paintedMix)
  const mixSurface =
    mixSurfaceRaw?.kind === 'create' && !user?.id ? null : mixSurfaceRaw
  useEffect(() => {
    if (paintedMix === null && !mixFromUrl) paintFeedMix(undefined)
  }, [paintedMix, mixFromUrl])

  useEffect(() => {
    if (!feedLive || readFeedStackPinned()) return
    const liveMix = mixSurfaceRaw ?? (paintedMix !== undefined ? paintedMix : null)
    if (!liveMix) clearFeedReturnPending()
  }, [feedLive, mixSurfaceRaw, paintedMix])

  useRegisterNavBack(null)

  const handleSelectVibe = (vibe: string) => {
    const next = selectedVibe === vibe ? 'ALL' : vibe
    const params = new URLSearchParams(searchParams.toString())
    if (next === 'ALL') {
      params.delete('vibe')
      setFilterAnnouncement('Showing all Moments')
      const qs = params.toString()
      router.push(qs ? `/feed?${qs}` : '/feed', { scroll: false })
      return
    }
    params.set('vibe', next.toLowerCase())
    setFilterAnnouncement(`Filtering by ${next.toLowerCase()}`)
    router.push(`/feed?${params.toString()}`, { scroll: false })
  }

  const clearVibeFilter = () => {
    if (selectedVibe === 'ALL') return
    handleSelectVibe(selectedVibe)
  }

  const handleSelectRank = (rank: 'NEW' | 'TRENDING' | 'TOP') => {
    setSelectedSort(prev => (prev === rank ? 'NEW' : rank))
  }

  const listReady = feedListReady(seeded, posts.length, loading)
  const hasOnScreenPosts = posts.length > 0
  const lyricsMixReady = listReady || hasOnScreenPosts
  const welcomeGatePending = useFeedWelcomeGatePending()
  const cachedFeedPosts = peekFeedPostsCache()
  const hasCachedFeedPosts = (cachedFeedPosts?.data?.length ?? 0) > 0
  const lyricsSnapshot = typeof window !== 'undefined' ? loadFeedLyricsSnapshot() : null
  const hasSnapshotPosts = isFeedLyricsSnapshotValid(lyricsSnapshot, { userId: user?.id ?? null })
  const coldFeedSkeleton = shouldShowFeedSkeleton({
    loading,
    postsLength: posts.length,
    seeded,
    hasCachedFeedPosts,
    hasSnapshotPosts,
  })
  const bodyWantsSkeleton = (coldFeedSkeleton || welcomeGatePending)
    && !hasOnScreenPosts

  const [deferPromoInsert, setDeferPromoInsert] = useState(false)
  useEffect(() => {
    if (!feedLive) setDeferPromoInsert(false)
  }, [feedLive])
  useEffect(() => {
    if (
      shouldDeferMemoryPromoInsert({
        listReady,
        lyricPostCount: lyricPostRows.length,
        signedIn: !!user?.id,
        ownMemoryCount,
      })
    ) {
      setDeferPromoInsert(true)
    }
  }, [listReady, lyricPostRows.length, user?.id, ownMemoryCount])

  const showFeedSkeleton = useDeferredSkeleton(bodyWantsSkeleton)

  const includeMemoryPromoBlocks = shouldIncludeMemoryPromoBlocks({
    signedIn: !!user?.id,
    ownMemoryCount,
    deferPromoInsert,
  })

  const mixedLyricRows = useMemo((): FeedLyricsRow[] => {
    if (!listReady && !hasOnScreenPosts) return []
    if (!listReady && hasOnScreenPosts) return lyricPostRows
    return buildFeedLyricsRows({
      lyricPosts: lyricPostRows,
      memories: feedMemories,
      peoplePool,
      signedIn: !!user?.id,
      promoAnchor,
      shortsStripAvailable:
        shortsStripPending
        || (!isFeedShortsComingSoon() && resolvedShortsMeetsMinimum && shortsStripTiles.length > 0),
      shortsStripPending,
      echoesBlock,
      echoesBlockPending,
      memoriesRowPending,
      peopleStripPending,
      memoryPromoBlocks: includeMemoryPromoBlocks,
    })
  }, [
    lyricPostRows,
    feedMemories,
    peoplePool,
    promoAnchor,
    listReady,
    hasOnScreenPosts,
    includeMemoryPromoBlocks,
    user?.id,
    resolvedShortsMeetsMinimum,
    resolvedShortsLoading,
    shortsStripTiles.length,
    shortsStripPending,
    echoesBlock,
    echoesBlockPending,
    memoriesRowPending,
    peopleStripPending,
    feedLive,
  ])

  const feedTabRestoredRef = useRef(false)
  const feedNavViaPopRef = useRef(false)
  const feedListMountedRef = useRef(false)
  useEffect(() => {
    feedListMountedRef.current = mixedLyricRows.length > 0
  }, [mixedLyricRows.length])

  useLayoutEffect(() => {
    if (!feedLive || feedContentTab !== 'lyrics') return
    const snap = loadFeedLyricsSnapshot()
    if (!isFeedLyricsSnapshotValid(snap, { userId: user?.id ?? null }) || !snap?.anchor) return
    const run = () => { scrollToFeedLyricsAnchor(snap.anchor!) }
    run()
    requestAnimationFrame(run)
  }, [feedLive, feedContentTab, mixedLyricRows.length, user?.id])

  useEffect(() => {
    if (!feedLive || feedContentTab !== 'lyrics') return
    let scrollThrottle = 0
    const persist = () => {
      if (posts.length === 0) return
      saveFeedLyricsSnapshot({
        userId: user?.id ?? null,
        tab: feedContentTab,
        posts,
        anchor: captureFeedLyricsAnchorFromDom('lyrics'),
      })
    }
    const onScroll = () => {
      const now = Date.now()
      if (now - scrollThrottle < 450) return
      scrollThrottle = now
      persist()
    }
    const sector = readFeedSubTabScroller('lyrics')
    sector?.addEventListener('scroll', onScroll, { passive: true })
    const onVis = () => {
      if (document.visibilityState === 'hidden') persist()
    }
    const onHide = () => persist()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', onHide)
    return () => {
      sector?.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', onHide)
    }
  }, [feedLive, feedContentTab, posts, user?.id])

  const debugEnabled = isFeedTabDebugEnabled(searchParams.toString())
  const [debugEvents, setDebugEvents] = useState<{ type: string; at: number }[]>([])
  const firstTouchRef = useRef<number | null>(null)
  useEffect(() => {
    if (!debugEnabled || !feedLive) return
    const push = (type: string) => {
      setDebugEvents((prev) => {
        const next = [...prev, { type, at: Date.now() }]
        return next.length > 14 ? next.slice(-14) : next
      })
    }
    push('debug-on')
    const onVis = () => push(`visibility:${document.visibilityState}`)
    const onShow = (e: PageTransitionEvent) => push(`pageshow:${e.persisted ? 'bfcache' : 'normal'}`)
    const onHide = () => push('pagehide')
    const onFocus = () => push('focus')
    const onTouch = () => {
      if (firstTouchRef.current == null) firstTouchRef.current = Date.now()
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pageshow', onShow)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('focus', onFocus)
    window.addEventListener('touchstart', onTouch, { passive: true })
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pageshow', onShow)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('touchstart', onTouch)
    }
  }, [debugEnabled, feedLive])
  const feedSubTabPaneProps = (tab: FeedContentTab, extraClass = '') => {
    const active = uiFeedContentTab === tab
    return {
      'data-margo-feed-subtab': tab,
      'data-margo-feed-subtab-pane-active': active ? '1' : undefined,
      className: `margo-feed-subtab-pane${active ? ' margo-feed-subtab-pane--active' : ''}${extraClass ? ` ${extraClass}` : ''}`,
      'aria-hidden': !active,
    } as const
  }

  useEffect(() => {
    ensureSectorMounted(feedContentTab)
  }, [feedContentTab, ensureSectorMounted])

  useEffect(() => {
    if (!feedLive) return
    const root = readFeedSubTabScroller('lyrics')
    return armFeedStackLinkCapture(root)
  }, [feedLive, mixedLyricRows.length])

  useEffect(() => {
    if (!feedLive) return
    const onPop = () => {
      feedNavViaPopRef.current = true
      const snap = readFeedReturnSnapshot()
      if (!snap) return
      const tab = parseFeedContentTab(new URLSearchParams(window.location.search).get('tab'))
      window.requestAnimationFrame(() => {
        const targetY = snap.tab === tab ? snap.y : undefined
        restoreFeedSubTabScroll(tab, targetY)
        applyFeedReturnHorizontals(snap)
        clearFeedReturnPending()
      })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [feedLive])

  useLayoutEffect(() => {
    if (!feedLive) {
      feedTabRestoredRef.current = false
      return
    }
  }, [feedLive])

  useEffect(() => {
    if (!feedLive) return
    const onReselect = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id
      if (id !== 'feed') return
      resetFeedTopChromeHide()
      paintFeedSubTab('lyrics')
      const params = applyFeedContentTab(new URLSearchParams(searchParams.toString()), 'lyrics')
      const qs = params.toString()
      router.replace(qs ? `/feed?${qs}` : '/feed', { scroll: false })
      feedTabRestoredRef.current = true
    }
    window.addEventListener('margo:primary-tab-reselect', onReselect)
    return () => window.removeEventListener('margo:primary-tab-reselect', onReselect)
  }, [feedLive, paintFeedSubTab, router, searchParams])

  useLayoutEffect(() => {
    if (!feedLive) return
    const viaPop = feedNavViaPopRef.current
    feedNavViaPopRef.current = false
    const pending = shouldReapplyFeedReturn()
    // Restore saved sub-tab only on Back (popstate) or explicit return pending — never on cold open.
    if (!shouldRestoreFeedSubTabSnapshot(viaPop, pending)) {
      feedTabRestoredRef.current = true
      return
    }
    if (feedTabRestoredRef.current && !pending && !viaPop) return
    const snap = readFeedReturnSnapshot()
    if (!snap) return
    const urlParams = new URLSearchParams(searchParams.toString())
    const urlTabPinned = feedUrlPinsContentTab(urlParams)
    if (urlTabPinned && !viaPop && pending && snap.tab !== feedContentTab) {
      clearFeedReturnPending()
      feedTabRestoredRef.current = true
      return
    }
    const sector = readFeedSubTabScroller(snap.tab)
    const liveY = sector?.scrollTop ?? 0
    if (pending && sector && Math.abs(liveY - snap.y) <= 8) {
      clearFeedReturnPending()
      applyFeedReturnHorizontals(snap)
      feedTabRestoredRef.current = true
      return
    }
    feedTabRestoredRef.current = true
    if (pending && sector && snap.y > 0) {
      restoreFeedSubTabScroll(snap.tab, snap.y)
      applyFeedReturnHorizontals(snap)
    }
    clearFeedReturnPending()
    if (snap.tab !== feedContentTab) {
      if (urlTabPinned && !viaPop) {
        feedTabRestoredRef.current = true
        return
      }
      const params = applyFeedContentTab(urlParams, snap.tab)
      if (snap.shortsAt != null && snap.tab === 'shorts') {
        params.set('shortsAt', String(snap.shortsAt))
      }
      const qs = params.toString()
      router.replace(qs ? `/feed?${qs}` : '/feed', { scroll: false })
    } else if (snap.shortsAt != null && feedContentTab === 'shorts' && !shortsAtParam) {
      const params = new URLSearchParams(searchParams.toString())
      params.set('shortsAt', String(snap.shortsAt))
      router.replace(`/feed?${params.toString()}`, { scroll: false })
    }
  }, [feedLive, feedContentTab, router, searchParams, shortsAtParam])

  useLayoutEffect(() => {
    if (!feedLive || highlightParam) return
    if (isFeedContentSubTab(feedContentTab) && !shouldReapplyFeedReturn()) return
    if (!listReady && !e2eFeedReturnFixture) return
    const snap = readFeedReturnSnapshot()
    if (!snap || snap.tab !== feedContentTab) return
    const sector = readFeedSubTabScroller(snap.tab)
    if (sector && Math.abs(sector.scrollTop - snap.y) > 5) {
      sector.scrollTop = snap.y
    }
    applyFeedReturnHorizontals(snap)
  }, [feedLive, listReady, e2eFeedReturnFixture, mixedLyricRows.length, highlightParam, feedContentTab])
  const hasActiveFilter = selectedVibe !== 'ALL' || selectedSort !== 'NEW'

  useEffect(() => {
    if (!highlightParam || !feedLive) return
    void reload()
  }, [highlightParam, feedLive, reload])

  useEffect(() => {
    if (!highlightParam || !listReady) return
    const found = posts.some((p) => p.id === highlightParam)
    if (!found) return
    if (highlightHandledRef.current === highlightParam) return
    highlightHandledRef.current = highlightParam

    setHighlightPostId(highlightParam)
    setSharedLabel(true)
    if (openLbParam) setAutoOpenLyricBackPostId(highlightParam)
    router.replace('/feed', { scroll: false })

    const scrollTimer = window.setTimeout(() => {
      if (openLbParam) return
      const el = document.getElementById(`feed-post-${highlightParam}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 120)

    const labelTimer = window.setTimeout(() => setSharedLabel(false), 2600)
    const glowTimer = window.setTimeout(() => setHighlightPostId(null), 3200)

    return () => {
      window.clearTimeout(scrollTimer)
      window.clearTimeout(labelTimer)
      window.clearTimeout(glowTimer)
    }
  }, [highlightParam, listReady, openLbParam, posts, router])

  const restoredScrollRef = useRef(false)
  const restoreTriesRef = useRef(0)

  useLayoutEffect(() => {
    if (!feedLive) {
      restoredScrollRef.current = false
      restoreTriesRef.current = 0
      return
    }
    if (feedContentTab !== 'lyrics') return
    if (!listReady || highlightParam || restoredScrollRef.current) return
    restoreTriesRef.current += 1
    const result = restoreActivePrimaryScroll()
    const done = result.anchored
      || (result.applied && !result.waitingForAnchor)
      || restoreTriesRef.current >= 6
    if (done) {
      restoredScrollRef.current = true
      syncFeedTopChromeFromScroll('lyrics')
      return
    }
    const frame = window.requestAnimationFrame(() => {
      const next = restoreActivePrimaryScroll()
      if (next.anchored || (next.applied && !next.waitingForAnchor)) {
        restoredScrollRef.current = true
        syncFeedTopChromeFromScroll('lyrics')
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [feedLive, listReady, posts.length, highlightParam])

  const exportMoment = useMemo(
    () => (exportPost ? resolveMargoMomentFromPost(exportPost) : null),
    // Feed rebuilds `exportPost` on every parent render. Key on the opened post id only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exportPost?.id],
  )

  const feedAuthorIds = useMemo(
    () => Array.from(new Set(posts.map((p) => p.authorUid).filter((id): id is string => !!id))),
    [posts],
  )

  const vibeFilterActive = selectedVibe !== 'ALL'

  if (e2eFeedReturnFixture) {
    return (
      <div
        className="margo-feed-page-root"
        style={{
          minHeight: '100vh',
          background: 'var(--bg)',
          position: 'relative',
          overflowX: 'hidden',
        }}
      >
        <FeedContentTabBar
          active={uiFeedContentTab}
          onChange={handleFeedContentTab}
          onPaintTab={paintFeedSubTab}
          shortsAvailable={resolvedShortsMeetsMinimum}
        />
        <E2eFeedReturnFixture />
        {mixSurface ? <FeedMixOverlay surface={mixSurface} /> : null}
      </div>
    )
  }

  return (
    <StoryRingProvider enabled={feedLive}>
    <StoryFeedAuthorSync authorIds={feedAuthorIds} />
    <FeedPostEvictProvider evict={evictFeedPost}>
    <PullToRefresh
      enabled={uiFeedContentTab === 'lyrics'}
      onRefreshingChange={setPtrBusy}
      onRefresh={async () => {
        const [latest] = await Promise.all([
          reload(),
          refetchNotifications(),
          refetchMessages(),
        ])
        applyImmediate(latest)
      }}
    >
    <div
      className="margo-feed-page-root"
      style={{
        minHeight: '100dvh',
        background: 'var(--bg)',
        position: 'relative',
        overflowX: 'hidden',
        overflowAnchor: 'none',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      <FeedFilterLiveRegion message={filterAnnouncement} />
      <FeedContentTabBar
        active={uiFeedContentTab}
        onChange={handleFeedContentTab}
        onPaintTab={paintFeedSubTab}
        shortsAvailable={resolvedShortsMeetsMinimum}
      />
      {vibeFilterActive && (
        <FeedVibeFilterBar
          vibeKey={selectedVibe}
          resultCount={feedContentTab === 'lyrics' && listReady ? feedItems.length : null}
          onClear={clearVibeFilter}
        />
      )}
      {!ptrBusy &&
      feedLive &&
      uiFeedContentTab === 'lyrics' &&
      livePill.active?.kind === 'posts' ? (
        <FeedLiveUpdatePill
          kind={livePill.active.kind}
          count={livePill.active.count}
          reducedMotion={reducedMotion}
          hidden={livePillScrollHidden}
          onActivate={() => {
            const kind = livePill.active?.kind
            if (kind === 'posts') {
              resetFeedTopChromeHide()
              const root = readFeedSubTabScroller('lyrics')
              if (root) flushPendingFeedLyrics(root, reducedMotion)
              else flushPending()
              window.requestAnimationFrame(() => highlightNewItems('[id^="feed-post-"]', 3))
            } else if (kind === 'songs') {
              openSongs()
            } else if (kind === 'artists') {
              openArtists()
            } else if (kind === 'memories') {
              handleFeedContentTab('memories')
              window.requestAnimationFrame(() => highlightNewItems('[data-margo-memory-tile]', 3))
            }
            setLivePillScrollHidden(true)
            livePill.acknowledge()
          }}
        />
      ) : null}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
        <div style={{ position: 'absolute', top: '-128px', left: '-128px', width: '384px', height: '384px', background: 'rgba(232,197,71,0.04)', borderRadius: '50%', filter: 'blur(80px)' }} />
        <div style={{ position: 'absolute', bottom: '-160px', right: '-160px', width: '384px', height: '384px', background: 'rgba(232,197,71,0.03)', borderRadius: '50%', filter: 'blur(80px)' }} />
      </div>

      <div className={`margo-feed-subtab-stack${vibeFilterActive ? ' margo-feed-subtab-stack--vibe' : ''}`}>
      {sectorShown('memories') ? (
        <main
          {...feedSubTabPaneProps('memories', 'margo-feed-column margo-feed-column--memories-grid margo-feed-tab-side-gutter')}
          style={{
            paddingBottom: 'var(--margo-page-padding-bottom)',
          }}
        >
          <FeedMemoriesCreateBar
            signedIn={!!user?.id}
            avatarUrl={identity?.avatarUrl ?? null}
            displayName={identity?.displayName ?? null}
            username={identity?.username ?? null}
          />
          <div className="margo-feed-memories-filter-chrome">
            <div className="margo-feed-memories-kinds" role="group" aria-label="Memory type">
              {(
                [
                  ['all', 'All'],
                  ['photo', 'Pictures'],
                  ['video', 'Videos'],
                  ['story', 'Stories'],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  className={`margo-feed-memories-kinds__chip${memoryKindFilter === kind ? ' margo-feed-memories-kinds__chip--active' : ''}`}
                  aria-pressed={memoryKindFilter === kind}
                  onClick={() => setMemoryKindFilter(kind)}
                >
                  {label}
                </button>
              ))}
            </div>
            {memoriesByAuthor ? <FeedMemoriesAuthorFilter username={memoriesByAuthor} /> : null}
          </div>
          {memoriesByAuthor && authorMemoriesLoading ? (
            <FeedMemoriesGridSkeleton count={4} />
          ) : feedGridShowSkeleton && !memoriesByAuthor ? (
            <FeedMemoriesGridSkeleton count={6} />
          ) : feedGridError && !memoriesByAuthor ? (
            <p style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.8125rem', color: 'var(--text-muted)', textAlign: 'center', padding: '48px 0' }}>
              Couldn&apos;t load memories.{' '}
              <button
                type="button"
                onClick={() => void retryFeedGridMemories()}
                style={{
                  border: 'none',
                  background: 'none',
                  color: 'var(--gold)',
                  font: 'inherit',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Try again
              </button>
            </p>
          ) : feedGridShowEmpty && !memoriesByAuthor ? (
            <p style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.8125rem', color: 'var(--text-muted)', textAlign: 'center', padding: '48px 0' }}>
              No memories in your feed yet.
            </p>
          ) : feedGridMemoriesByKind.length === 0 ? (
            <p style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.8125rem', color: 'var(--text-muted)', textAlign: 'center', padding: '48px 0' }}>
              No memories in your feed yet.
            </p>
          ) : (
            <>
              <div className="margo-feed-memories-grid">
                {feedGridMemoriesByKind.map((m) => (
                  <MemoryFeedGridTile key={m.id} memory={m} videoPreview={uiFeedContentTab === 'memories'} />
                ))}
              </div>
              {feedGridLoadingMore ? (
                <div className="margo-feed-memories-grid margo-feed-memories-grid--more" aria-hidden>
                  <FeedMemoriesGridSkeleton count={3} />
                </div>
              ) : null}
              {feedGridHasMore && !memoriesByAuthor ? (
                <div ref={feedMemoriesSentinelRef} className="margo-feed-memories-grid-sentinel" aria-hidden />
              ) : null}
              {memoriesByAuthor && authorHasMore ? (
                <button
                  type="button"
                  className="margo-feed-memories-author-more"
                  disabled={authorMemoriesLoadingMore}
                  onClick={() => loadMoreAuthorMemories()}
                >
                  {authorMemoriesLoadingMore ? 'Loading…' : 'Load more'}
                </button>
              ) : null}
            </>
          )}
        </main>
      ) : null}

      {sectorShown('echoes') ? (
        <div {...feedSubTabPaneProps('echoes')}>
          <FeedEchoesTab fetchEnabled={uiFeedContentTab === 'echoes'} />
        </div>
      ) : null}

      {sectorShown('shorts') ? (
        <div {...feedSubTabPaneProps('shorts')}>
          {isFeedShortsComingSoon() ? (
            <FeedShortsComingSoon vibeFilterActive={vibeFilterActive} />
          ) : (
            <FeedShortsPager
              clips={resolvedShortsClips}
              dailyPool={resolvedShortsDailyPool}
              loading={resolvedShortsLoading}
              meetsMinimum={resolvedShortsMeetsMinimum}
              signedIn={!!user?.id}
              onRequireSignIn={() => requireAuth({ returnTo: '/feed?tab=shorts' })}
              vibeFilterActive={vibeFilterActive}
              followedArtistProfileIds={followingIds}
              tabActive={feedLive && uiFeedContentTab === 'shorts'}
              initialIndex={shortsInitialIndex}
            />
          )}
        </div>
      ) : null}

      <main
        {...feedSubTabPaneProps('lyrics', 'margo-feed-column margo-feed-tab-side-gutter')}
        style={{
          paddingBottom: 'var(--margo-page-padding-bottom)',
        }}
      >
        {feedLive && isMobileViewport !== true && (
          <div className="margo-story-ring-tray">
            <StoryRing
              onAddStory={() => {
                toast('Open a Moment and tap Add to Story in the export sheet.')
              }}
            />
          </div>
        )}

        {hasActiveFilter && (
          <div style={{ display: 'flex', gap: '6px', padding: '4px 0 16px' }}>
            {selectedSort !== 'NEW' && (
              <button
                type="button"
                onClick={() => setSelectedSort('NEW')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  minHeight: 'var(--margo-touch-min)',
                  padding: '4px 10px', borderRadius: '50px',
                  background: 'transparent', border: '1px solid var(--gold-border)', cursor: 'pointer',
                  fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.55rem', fontWeight: 700,
                  letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--gold)',
                }}
              >{selectedSort} <CloseIcon size={10} color="var(--gold)" /></button>
            )}
          </div>
        )}

        {sharedLabel && (
          <p style={{
            fontFamily: 'var(--font-lora), serif',
            fontStyle: 'normal',
            fontSize: '0.92rem',
            color: 'var(--gold)',
            textAlign: 'center',
            margin: '0 0 20px',
          }}>
            Moment shared
          </p>
        )}
        {showFeedSkeleton && mixedLyricRows.length === 0 && <FeedPostSkeletonList count={4} />}

        {lyricsMixReady && !loading && seeded && lyricPostRows.length === 0 && !mixedLyricRows.some((r) => r.kind !== 'post') && (
          <div style={{ textAlign: 'center', padding: '64px 0' }}>
            <p style={{ fontFamily: 'var(--font-lora), serif', fontStyle: 'normal', color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '16px' }}>
              {selectedVibe === 'ALL'
                ? 'Quiet for now.'
                : `Nothing tagged ${selectedVibe.toLowerCase()} yet.`}
            </p>
            <Link href="/compose" style={{
              padding: '10px 24px', border: '1px solid var(--border)',
              borderRadius: '50px', color: 'var(--text-secondary)',
              fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem',
              letterSpacing: '1px', textTransform: 'uppercase', textDecoration: 'none',
            }}>Share a lyric</Link>
          </div>
        )}

        <div className="margo-feed-post-list">
          {lyricsMixReady && mixedLyricRows.map((item) => {
            if (item.kind === 'memories-row') {
              return (
                <FeedBlockShell key={item.key} blockName="memories-row" planKey={item.planKey} className="margo-feed-block-shell">
                  {item.pending || (feedMemoriesLoading && item.memories.length === 0) ? (
                    <FeedMemoriesRowSkeleton />
                  ) : (
                    <FeedMemoriesRow memories={item.memories} hasMore={item.hasMore} />
                  )}
                </FeedBlockShell>
              )
            }
            if (item.kind === 'echoes-ask') {
              return (
                <FeedBlockShell key={item.key} blockName="echoes-ask" planKey={item.planKey} className="margo-feed-block-shell">
                  {item.pending || !item.block ? (
                    <FeedEchoesSlimSkeleton />
                  ) : (
                    <FeedEchoesSlimCard block={item.block} signedIn={!!user?.id} />
                  )}
                </FeedBlockShell>
              )
            }
            if (item.kind === 'people') {
              return (
                <FeedBlockShell key={item.key} blockName="people" planKey={item.planKey} className="margo-feed-block-shell">
                  {item.pending ? (
                    <FeedPeopleStripSkeleton />
                  ) : (
                    <FeedPeopleStrip
                      people={item.people}
                      followingIds={followingIds}
                      onFollowed={(id) => setFollowedFromStrip((prev) => new Set(prev).add(id))}
                    />
                  )}
                </FeedBlockShell>
              )
            }
            if (item.kind === 'memory-promo') {
              return (
                <FeedBlockShell key={item.key} blockName={`memory-promo-${item.promoKind}`} planKey={item.planKey} className="margo-feed-block-shell">
                  <FeedMemoryPromoCard promoKind={item.promoKind} />
                </FeedBlockShell>
              )
            }
            if (item.kind === 'shorts-strip') {
              return (
                <FeedBlockShell key={item.key} blockName="shorts-strip" planKey={item.planKey} className="margo-feed-block-shell">
                  {shortsStripPending && shortsStripTiles.length === 0 ? (
                    <FeedShortsStripSkeleton />
                  ) : (
                    <FeedShortsStrip tiles={shortsStripTiles} />
                  )}
                </FeedBlockShell>
              )
            }
            const post = item.post
            const cardProps = {
              post,
              resonated: resonated.has(post.id),
              resonateCount: postStats[post.id]?.resonateCount ?? post.resonates ?? 0,
              echoCount: postStats[post.id]?.echoCount ?? post.replies ?? 0,
              onResonate: toggleResonate,
              replayed: replayed.has(post.id),
              replayCount: replayBase(post.id, post.replays ?? 0),
              onReplay: (id: string) => repost(id, replayBase(id, id === post.id ? (post.replays ?? 0) : 0)),
              onQuoteReplay: (id: string, text: string) => quoteRepost(id, text, replayBase(id, id === post.id ? (post.replays ?? 0) : 0)),
              onUndoReplay: (id: string) => undoRepost(id, replayBase(id, id === post.id ? (post.replays ?? 0) : 0)),
              echoReplayed: (id: string) => replayed.has(id),
              echoReplayCount: (id: string) => replayBase(id, 0),
              replayNote: quoteFor(post.id),
              echoReplayNote: (id: string) => quoteFor(id),
              onExport: handleExport,
              isNew: newIds.has(post.id),
              isTrending: trendingIds.has(post.id),
              isTop: topIds.has(post.id),
              onSelectVibe: handleSelectVibe,
              onSelectRank: handleSelectRank,
            }
            if (item.isReplay) {
              return (
                <ReplayAttribution
                  key={item.key}
                  username={item.replayerUsername ?? null}
                  displayName={item.replayerDisplayName ?? null}
                  avatarUrl={item.replayerAvatarUrl ?? null}
                  quoteText={item.quoteText ?? null}
                  cardProps={{ ...cardProps, variant: 'compact' }}
                />
              )
            }
            return (
              <MemoFeedPostCard
                key={item.key}
                {...cardProps}
                domId={`feed-post-${post.id}`}
                highlightShared={highlightPostId === post.id}
                openLyricBack={autoOpenLyricBackPostId === post.id}
                onLyricBackPanelChange={(open) => {
                  if (!open && autoOpenLyricBackPostId === post.id) {
                    setAutoOpenLyricBackPostId(null)
                  }
                }}
              />
            )
          })}
        </div>

        {listReady && lyricPostRows.length > 0 && (
          <FeedOceanFooter
            hasMore={hasMoreOlder}
            loadingOlder={loadingOlder}
            onLoadOlder={() => void loadOlder()}
          />
        )}
      </main>
      </div>

      <CardExportModal
        open={!!exportPost}
        onOpenChange={(o) => { if (!o) setExportPost(null) }}
        returnFocusPostId={exportPost?.id ?? null}
        moment={exportMoment}
        enablePromote={
          !!exportPost
          && !!user?.id
          && exportPost.authorUid === user.id
          && !!identity?.isArtist
          && identity.artistStatus === 'active'
        }
      />
    </div>
    </PullToRefresh>
    </FeedPostEvictProvider>
      {feedLive && (
        <StoriesPortalDock
          onAddStory={() => {
            toast('Open a Moment and tap Add to Story in the export sheet.')
          }}
        />
      )}
      {mixSurface ? <FeedMixOverlay surface={mixSurface} /> : null}
      {debugEnabled && feedLive ? (
        <FeedTabDebugPanel
          snapshot={{
            wasDiscarded: readWasDiscarded(),
            navigationType: readNavigationType(),
            recentEvents: debugEvents,
            firstTouchAt: firstTouchRef.current,
            feedListLength: mixedLyricRows.length,
            ownMemoryCount,
            loading,
            listReady,
            lyricsMixReady,
            snapshotPostCount: lyricsSnapshot?.posts?.length ?? 0,
            listMounted: feedListMountedRef.current,
          }}
        />
      ) : null}
    </StoryRingProvider>
  )
}