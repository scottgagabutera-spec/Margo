'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { StageMomentCard } from '@/components/stage/stage-moment-card'
import {
  ShortsCenterPauseIcon,
  ShortsCenterPlayIcon,
  ShortsMuteIcon,
} from '@/components/feed-shorts-chrome-icons'
import {
  getAudioEngineState,
  stop,
  subscribeAudioEngine,
  warmUrls,
  setVolume,
  toggleMute,
  togglePlayPause,
} from '@/lib/audio-engine'
import { MomentExportPreviewFrame } from '@/components/moment-export-preview-frame'
import { emotionToVibeLabel } from '@/lib/moment/vibe'
import { isLivingAtmosphere, type AtmosphereId } from '@/lib/atmosphere'
import type { LyricMoment } from '@/lib/lyric-moments-board'
import { playLyricMomentShort } from '@/lib/lyric-moment-playback'
import { isBlockedFeedShortsMediaUrl } from '@/lib/feed-shorts-media-url'
import { pickShortsLook } from '@/lib/shorts-looks'
import { getShortsChromeTokens } from '@/lib/shorts-chrome-tokens'
import { ChevronDownIcon, ChevronUpIcon } from '@/components/icons'
import {
  computeShortsFrameLayoutForViewport,
  SHORTS_ACTION_RAIL_PX,
  SHORTS_DESKTOP_MIN_WIDTH,
  type ShortsFrameLayout,
} from '@/lib/shorts-frame-layout'
import {
  buildNextShortsPlaylistBatch,
  buildStableInitialPlaylist,
  feedShortsClipStableKey,
  mergeAppendedPlaylist,
} from '@/lib/feed-shorts-stable-playlist'
import { utcDayKey } from '@/lib/shorts-shelf-rotation'
import type { StageCardThemeId } from '@/lib/moment/stage-theme'
import { writeFeedReturnSnapshot } from '@/lib/margo-feed-return'
import {
  beginShortsPlay,
  endShortsWatch,
  feedShortsClipKey,
  updateShortsProgress,
  type FeedShortsPlaybackMark,
} from '@/lib/analytics/feed-shorts-session'
import {
  trackShortsCompleted,
  trackShortsImpression,
  trackShortsPlayStarted,
  trackShortsReplayed,
  trackShortsSkipped,
  trackShortsWatchDuration,
} from '@/lib/analytics/shorts-events'
import {
  artistKeyForSeen,
  readShortsSeenDevice,
  recordShortsSeenOnDevice,
  SHORTS_SEEN_DWELL_MS,
} from '@/lib/feed-shorts-seen-device'
import { utcHourSlot } from '@/lib/shorts-shelf-rotation'

const ANON_PLAYS_BEFORE_SIGNUP = 5
const SHORTS_UNMUTE_STORAGE_KEY = 'margo-shorts-unmuted'

function readShortsUnmutePref(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(SHORTS_UNMUTE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function persistShortsUnmutePref(unmuted: boolean): void {
  try {
    window.localStorage.setItem(SHORTS_UNMUTE_STORAGE_KEY, unmuted ? '1' : '0')
  } catch {
    /* private mode */
  }
}

function findSettledSlideIndex(scroller: HTMLElement, stridePx: number): number {
  const slides = scroller.querySelectorAll<HTMLElement>('[data-shorts-slide]')
  if (!slides.length) return 0
  const stride = stridePx > 0 ? stridePx : slides[0].offsetHeight
  if (stride > 0) {
    const idx = Math.round(scroller.scrollTop / stride)
    return Math.max(0, Math.min(slides.length - 1, idx))
  }
  return Number(slides[0].dataset.shortsIndex) || 0
}

type SlideProps = {
  clip: LyricMoment
  index: number
  isSettled: boolean
  isPlaying: boolean
  progressPct: number
  atmosphereId: AtmosphereId
  stageThemeId: StageCardThemeId
  vibeLabel: string | null
  reduceMotion: boolean
  showCenterPlay: boolean
  showSignupOnPlay: boolean
  soundOn: boolean
  desktopLayout: boolean
  onTapVideo: () => void
  onToggleMute: () => void
  onCenterPlay: () => void
  onSignup: () => void
  lyricAnimate: boolean
}

function chromeStyleVars(tokens: ReturnType<typeof getShortsChromeTokens>): CSSProperties {
  return {
    ['--margo-shorts-chrome-title' as string]: tokens.title,
    ['--margo-shorts-chrome-artist' as string]: tokens.artist,
    ['--margo-shorts-chrome-icon' as string]: tokens.icon,
    ['--margo-shorts-chrome-progress-track' as string]: tokens.progressTrack,
    ['--margo-shorts-chrome-progress-fill' as string]: tokens.progressFill,
    ['--margo-shorts-chrome-mute-bg' as string]: tokens.muteChipBg,
    ['--margo-shorts-chrome-mute-border' as string]: tokens.muteChipBorder,
    ['--margo-shorts-chrome-signup-ink' as string]: tokens.signupInk,
    ['--margo-shorts-chrome-signup-bg' as string]: tokens.signupBg,
    ['--margo-shorts-chrome-signup-border' as string]: tokens.signupBorder,
    ['--margo-shorts-chrome-scrim' as string]: tokens.centerScrim,
  }
}

function FeedShortsSlide({
  clip,
  index,
  isSettled,
  isPlaying,
  progressPct,
  atmosphereId,
  stageThemeId,
  vibeLabel,
  reduceMotion,
  showCenterPlay,
  showSignupOnPlay,
  soundOn,
  desktopLayout,
  onTapVideo,
  onToggleMute,
  onCenterPlay,
  onSignup,
  lyricAnimate,
}: SlideProps) {
  const [tapFlash, setTapFlash] = useState<'play' | 'pause' | null>(null)
  const effectOwnsFill = !reduceMotion && isLivingAtmosphere(atmosphereId)
  const chromeTokens = getShortsChromeTokens(stageThemeId, atmosphereId)

  useEffect(() => {
    if (!tapFlash) return
    const t = window.setTimeout(() => setTapFlash(null), 560)
    return () => window.clearTimeout(t)
  }, [tapFlash])

  return (
    <section
      className="margo-feed-shorts-slide"
      data-shorts-slide
      data-shorts-index={index}
      data-shorts-active={isSettled ? '1' : '0'}
      data-shorts-theme={stageThemeId}
      data-shorts-atmosphere={atmosphereId}
    >
      <div className="margo-feed-shorts-slide__row">
        <div
          className="margo-feed-shorts-slide__frame"
          style={chromeStyleVars(chromeTokens)}
        >
        <MomentExportPreviewFrame
          shapeId="vertical"
          framed
          fillParent
          style={{ height: '100%', width: '100%' }}
        >
          <StageMomentCard
            lyric={clip.line}
            songTitle={clip.songTitle}
            artistName={clip.artist}
            artwork={clip.artwork}
            vibeLabel={vibeLabel}
            cardThemeId={stageThemeId}
            atmosphereId={atmosphereId}
            effectOwnsFill={effectOwnsFill}
            shortsFeedStableLook
            shapeId="vertical"
            hideVibeChrome
            hideShortsMark
            shortsLyricAnimate={lyricAnimate}
            canPlay={false}
            playing={isPlaying}
            style={{ height: '100%', minHeight: '100%' }}
          />
        </MomentExportPreviewFrame>
            {isSettled ? (
              <>
                <button
                  type="button"
                  className="margo-feed-shorts-slide__tap-surface"
              aria-label={isPlaying ? 'Pause Short' : 'Play Short'}
              onClick={() => {
                if (!reduceMotion) setTapFlash(isPlaying ? 'pause' : 'play')
                onTapVideo()
              }}
            />
            {tapFlash && !reduceMotion ? (
              <span className="margo-feed-shorts-slide__tap-flash" aria-hidden>
                {tapFlash === 'pause' ? <ShortsCenterPauseIcon size={44} /> : <ShortsCenterPlayIcon size={44} />}
              </span>
            ) : null}
            <button
              type="button"
              className="margo-feed-shorts-slide__mute"
              aria-label={soundOn ? 'Mute Short audio' : 'Unmute Short audio'}
              aria-pressed={soundOn}
              onClick={(e) => {
                e.stopPropagation()
                onToggleMute()
              }}
            >
              <ShortsMuteIcon muted={!soundOn} color={chromeTokens.icon} />
            </button>
            {showCenterPlay && !desktopLayout ? (
              <button
                type="button"
                className="margo-feed-shorts-slide__center-play"
                aria-label="Play Short"
                onClick={(e) => {
                  e.stopPropagation()
                  onCenterPlay()
                }}
              >
                <ShortsCenterPlayIcon />
              </button>
            ) : null}
            <div className="margo-feed-shorts-slide__chrome-bottom">
              {showSignupOnPlay ? (
                <button
                  type="button"
                  className="margo-feed-shorts-slide__signup-cta"
                  aria-label="Sign up to play Shorts"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSignup()
                  }}
                >
                  Sign up
                </button>
              ) : null}
              <div
                className="margo-feed-shorts-slide__progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progressPct * 100)}
                aria-label="Short playback progress"
              >
                <div
                  className="margo-feed-shorts-slide__progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, progressPct * 100))}%` }}
                />
              </div>
              {desktopLayout && showCenterPlay ? (
                <button
                  type="button"
                  className="margo-feed-shorts-slide__footer-play"
                  aria-label="Play Short"
                  onClick={(e) => {
                    e.stopPropagation()
                    onCenterPlay()
                  }}
                >
                  <ShortsCenterPlayIcon />
                </button>
              ) : null}
            </div>
          </>
        ) : null}
        </div>
        <div className="margo-feed-shorts-slide__action-rail" aria-hidden />
      </div>
    </section>
  )
}

type Props = {
  clips: LyricMoment[]
  /** Full daily pool for append-only batches (optional e2e / fixture). */
  dailyPool?: LyricMoment[]
  loading: boolean
  meetsMinimum: boolean
  signedIn: boolean
  onRequireSignIn: () => boolean
  vibeFilterActive?: boolean
  followedArtistProfileIds?: ReadonlySet<string>
  tabActive: boolean
  initialIndex?: number
}

export function FeedShortsPager({
  clips,
  dailyPool,
  loading,
  meetsMinimum,
  signedIn,
  onRequireSignIn,
  vibeFilterActive = false,
  followedArtistProfileIds,
  tabActive,
  initialIndex = 0,
}: Props) {
  const withVibeClass = vibeFilterActive ? ' margo-feed-shorts-shell--with-vibe' : ''
  const emptyWithVibe = vibeFilterActive ? ' margo-feed-shorts-empty--with-vibe' : ''
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [settledIndex, setSettledIndex] = useState(() => Math.max(0, initialIndex))
  const [playingKey, setPlayingKey] = useState<string | null>(null)
  const isScrollingRef = useRef(false)
  const settledIndexRef = useRef(0)
  const tabActiveRef = useRef(tabActive)
  const loopClipRef = useRef<LyricMoment | null>(null)
  const userPausedRef = useRef(false)
  const [soundOn, setSoundOn] = useState(false)
  const [progressPct, setProgressPct] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const [anonPlaysCompleted, setAnonPlaysCompleted] = useState(0)
  const [reduceMotion, setReduceMotion] = useState(false)
  const [desktopLayout, setDesktopLayout] = useState(
    () =>
      typeof window !== 'undefined'
      && window.matchMedia(`(min-width: ${SHORTS_DESKTOP_MIN_WIDTH}px)`).matches,
  )
  const anonPlayedKeysRef = useRef(new Set<string>())
  const signedInRef = useRef(signedIn)
  const lastAutoIndexRef = useRef<number>(-1)
  const utcDay = utcDayKey(new Date())

  const layoutRef = useRef<ShortsFrameLayout | null>(null)
  const impressedKeysRef = useRef(new Set<string>())
  const playbackMarkRef = useRef<FeedShortsPlaybackMark | null>(null)
  const activeClipRef = useRef<LyricMoment | null>(null)
  const completedKeysRef = useRef(new Set<string>())
  const [playlist, setPlaylist] = useState<LyricMoment[]>([])
  const playlistKeysRef = useRef(new Set<string>())
  const appendBatchRef = useRef(0)
  const playlistSourceRef = useRef('')
  const lastAppendAtSettledRef = useRef(-1)

  const pool = dailyPool && dailyPool.length > 0 ? dailyPool : clips

  useEffect(() => {
    if (loading || !meetsMinimum) return
    const sourceKey = clips.map((c) => feedShortsClipStableKey(c)).join('|')
    if (playlist.length === 0 && clips.length > 0) {
      playlistSourceRef.current = sourceKey
      const initial = buildStableInitialPlaylist(clips)
      setPlaylist(initial)
      playlistKeysRef.current = new Set(initial.map(feedShortsClipStableKey))
      return
    }
    if (playlist.length > 0 && sourceKey !== playlistSourceRef.current && clips.length > 0) {
      playlistSourceRef.current = sourceKey
      const initial = buildStableInitialPlaylist(clips)
      setPlaylist(initial)
      playlistKeysRef.current = new Set(initial.map(feedShortsClipStableKey))
      appendBatchRef.current = 0
    }
  }, [clips, loading, meetsMinimum, playlist.length])

  const displayClips = playlist

  useEffect(() => {
    if (!tabActive || vibeFilterActive || pool.length === 0 || displayClips.length === 0) return
    if (settledIndex < displayClips.length - 2) return
    if (playlistKeysRef.current.size >= pool.length) return
    if (lastAppendAtSettledRef.current === settledIndex) return
    lastAppendAtSettledRef.current = settledIndex
    appendBatchRef.current += 1
    const next = buildNextShortsPlaylistBatch(
      pool,
      playlistKeysRef.current,
      readShortsSeenDevice(),
      utcHourSlot(new Date()) + appendBatchRef.current,
    )
    if (next.length === 0) return
    setPlaylist((prev) => {
      const merged = mergeAppendedPlaylist(prev, next)
      playlistKeysRef.current = new Set(merged.map(feedShortsClipStableKey))
      return merged
    })
  }, [displayClips.length, pool, settledIndex, tabActive, vibeFilterActive])

  const syncFrameMetrics = useCallback(() => {
    const root = scrollerRef.current
    if (!root) return
    const styles = getComputedStyle(document.documentElement)
    const nav = parseFloat(styles.getPropertyValue('--nav-height')) || 72
    const tabBar = parseFloat(styles.getPropertyValue('--margo-feed-tab-bar-h')) || 40
    const vibeBar = vibeFilterActive
      ? parseFloat(styles.getPropertyValue('--margo-feed-vibe-bar-h')) || 0
      : 0
    const mobileTabBar = parseFloat(styles.getPropertyValue('--margo-tabbar-h')) || 80

    const layout = computeShortsFrameLayoutForViewport(
      window.innerWidth,
      window.innerHeight,
      { navPx: nav, feedTabBarPx: tabBar, vibeBarPx: vibeBar, mobileTabBarPx: mobileTabBar },
    )
    const shell = root.parentElement
    const viewportH =
      shell instanceof HTMLElement
        ? Math.round(shell.getBoundingClientRect().height)
        : Math.max(1, root.clientHeight || layout.slideStridePx)
    const stridePx = Math.max(1, viewportH)
    layoutRef.current = { ...layout, slideStridePx: stridePx, frameHeightPx: stridePx }
    root.style.setProperty('--margo-shorts-frame-w', `${layout.frameWidthPx}px`)
    root.style.setProperty('--margo-shorts-frame-h', `${layout.frameHeightPx}px`)
    root.style.setProperty('--margo-shorts-slide-h', `${stridePx}px`)
    root.style.setProperty('--margo-shorts-action-rail-w', `${SHORTS_ACTION_RAIL_PX}px`)
    root.dataset.shortsCols = '1'
    if (shell instanceof HTMLElement && shell.classList.contains('margo-feed-shorts-shell')) {
      shell.style.setProperty('--margo-shorts-frame-w', `${layout.frameWidthPx}px`)
    }
    root.querySelectorAll<HTMLElement>('.margo-feed-shorts-slide__frame').forEach((frame) => {
      if (layout.frameHeightPx < 400) {
        frame.dataset.shortsTight = '1'
      } else {
        delete frame.dataset.shortsTight
      }
    })
  }, [vibeFilterActive])

  const scrollToShortIndex = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
    const root = scrollerRef.current
    const layout = layoutRef.current
    if (!root || !layout || displayClips.length === 0) return
    const next = Math.max(0, Math.min(displayClips.length - 1, index))
    root.scrollTo({ top: next * layout.slideStridePx, behavior })
  }, [displayClips.length])

  useEffect(() => {
    if (!tabActive || displayClips.length === 0) return
    scrollToShortIndex(initialIndex, 'auto')
  }, [tabActive, displayClips.length, initialIndex, scrollToShortIndex])

  const flushShortsWatch = useCallback(
    (clip: LyricMoment | null, reason: 'skip' | 'leave') => {
      const end = endShortsWatch(playbackMarkRef.current, Date.now())
      playbackMarkRef.current = null
      if (!clip || !end) return
      if (end.completed) {
        if (!completedKeysRef.current.has(end.clipKey)) {
          completedKeysRef.current.add(end.clipKey)
          trackShortsCompleted(clip)
        }
        trackShortsWatchDuration(clip, end.watchedMs, end.progress)
        return
      }
      if (reason === 'skip') {
        trackShortsSkipped(clip, end.watchedMs, end.progress)
      } else {
        trackShortsWatchDuration(clip, end.watchedMs, end.progress)
      }
    },
    [],
  )

  const commitSettledFromDom = useCallback(() => {
    const root = scrollerRef.current
    if (!root) return
    const prevIdx = settledIndexRef.current
    const prevClip = displayClips[prevIdx] ?? null
    if (isScrollingRef.current && prevClip) {
      flushShortsWatch(prevClip, 'skip')
    }
    isScrollingRef.current = false
    userPausedRef.current = false
    setUserPaused(false)
    setProgressPct(0)
    setPlayingKey(null)
    const stride = layoutRef.current?.slideStridePx ?? 0
    const idx = findSettledSlideIndex(root, stride)
    settledIndexRef.current = idx
    setSettledIndex(idx)
    writeFeedReturnSnapshot({ tab: 'shorts', shortsAt: idx })
    if (idx !== prevIdx) {
      lastAutoIndexRef.current = -1
    }
  }, [displayClips, flushShortsWatch])

  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${SHORTS_DESKTOP_MIN_WIDTH}px)`)
    const syncLayoutMode = () => {
      setDesktopLayout(mq.matches)
      syncFrameMetrics()
      commitSettledFromDom()
    }
    syncLayoutMode()
    mq.addEventListener('change', syncLayoutMode)
    return () => mq.removeEventListener('change', syncLayoutMode)
  }, [commitSettledFromDom, syncFrameMetrics])

  useLayoutEffect(() => {
    syncFrameMetrics()
  }, [syncFrameMetrics, loading, meetsMinimum, displayClips.length])

  useLayoutEffect(() => {
    if (loading || !meetsMinimum) return
    syncFrameMetrics()
    commitSettledFromDom()
  }, [loading, meetsMinimum, displayClips.length, syncFrameMetrics, commitSettledFromDom])

  useEffect(() => {
    const root = scrollerRef.current
    if (!root) return
    syncFrameMetrics()
    window.addEventListener('resize', syncFrameMetrics)
    let ro: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncFrameMetrics)
      ro.observe(root)
    }
    return () => {
      window.removeEventListener('resize', syncFrameMetrics)
      ro?.disconnect()
    }
  }, [syncFrameMetrics])

  useEffect(() => {
    setSoundOn(readShortsUnmutePref())
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduceMotion(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    signedInRef.current = signedIn
    if (signedIn) {
      anonPlayedKeysRef.current = new Set()
      setAnonPlaysCompleted(0)
    }
  }, [signedIn])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    if (tabActive) {
      root.setAttribute('data-margo-feed-shorts-active', '1')
    } else {
      root.removeAttribute('data-margo-feed-shorts-active')
    }
    return () => root.removeAttribute('data-margo-feed-shorts-active')
  }, [tabActive])

  useEffect(() => {
    tabActiveRef.current = tabActive
    if (!tabActive) {
      flushShortsWatch(activeClipRef.current, 'leave')
      stop()
      setPlayingKey(null)
      lastAutoIndexRef.current = -1
      isScrollingRef.current = false
    } else {
      syncFrameMetrics()
      const root = scrollerRef.current
      if (root) {
        const stride = layoutRef.current?.slideStridePx ?? 0
        const idx = findSettledSlideIndex(root, stride)
        settledIndexRef.current = idx
        setSettledIndex(idx)
      }
    }
  }, [flushShortsWatch, syncFrameMetrics, tabActive])

  useEffect(() => {
    activeClipRef.current = displayClips[settledIndex] ?? null
  }, [displayClips, settledIndex])

  useEffect(() => {
    if (!tabActive) return
    const clip = displayClips[settledIndex]
    if (!clip) return
    const key = feedShortsClipKey(clip.songId, clip.lineId)
    if (impressedKeysRef.current.has(key)) return

    const root = scrollerRef.current
    const slide = root?.querySelector<HTMLElement>(`[data-shorts-index="${settledIndex}"]`)
    if (!root || !slide) return

    if (typeof IntersectionObserver === 'undefined') {
      impressedKeysRef.current.add(key)
      trackShortsImpression(clip)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.55) continue
          if (impressedKeysRef.current.has(key)) return
          impressedKeysRef.current.add(key)
          trackShortsImpression(clip)
          observer.disconnect()
        }
      },
      { root, threshold: [0.55, 0.7, 0.85] },
    )
    observer.observe(slide)
    return () => observer.disconnect()
  }, [displayClips, settledIndex, tabActive])

  useEffect(() => {
    if (!tabActive) return
    const clip = displayClips[settledIndex]
    if (!clip) return
    const dwellTimer = window.setTimeout(() => {
      recordShortsSeenOnDevice(clip.songId, artistKeyForSeen(clip))
    }, SHORTS_SEEN_DWELL_MS)
    return () => window.clearTimeout(dwellTimer)
  }, [displayClips, settledIndex, tabActive])

  const applyShortsVolume = useCallback((wantSound: boolean) => {
    const state = getAudioEngineState()
    if (wantSound) {
      if (state.muted) toggleMute()
      if (state.volume === 0) setVolume(1)
    } else if (!state.muted || state.volume > 0) {
      setVolume(0)
    }
  }, [])

  const playClip = useCallback(
    (moment: LyricMoment, fromUserGesture: boolean) => {
      if (!moment.audioUrl || isBlockedFeedShortsMediaUrl(moment.audioUrl)) return
      if (fromUserGesture) setAutoplayBlocked(false)
      loopClipRef.current = moment
      applyShortsVolume(soundOn)
      playLyricMomentShort(moment)
    },
    [applyShortsVolume, soundOn],
  )

  useEffect(() => {
    settledIndexRef.current = settledIndex
  }, [settledIndex])

  useEffect(() => {
    return subscribeAudioEngine((state) => {
      if (state.error?.includes('Play blocked')) {
        setAutoplayBlocked(true)
      }
      if (!state.playing || state.mode === 'idle' || state.mode === 'full') {
        setPlayingKey(null)
        if (
          state.mode === 'snippet'
          && !state.playing
          && !state.buffering
          && tabActiveRef.current
          && !isScrollingRef.current
          && !userPausedRef.current
          && !state.error
        ) {
          const clip = loopClipRef.current
          const idx = settledIndexRef.current
          const current = displayClips[idx]
          if (
            clip
            && current
            && clip.songId === current.songId
            && clip.lineId === current.lineId
            && current.audioUrl
          ) {
            window.setTimeout(() => {
              if (isScrollingRef.current || !tabActiveRef.current || userPausedRef.current) return
              const wantSound = readShortsUnmutePref()
              applyShortsVolume(wantSound)
              playLyricMomentShort(current)
            }, 40)
          }
        }
        return
      }
      if (state.snippet) {
        const playKey = `${state.songId}_${state.snippet.lineIndex}`
        const idx = settledIndexRef.current
        const clip = displayClips[idx]
        const clipKey = clip ? feedShortsClipKey(clip.songId, clip.lineId) : playKey
        if (state.playing && clip && playKey === clipKey) {
          if (
            !playbackMarkRef.current
            || playbackMarkRef.current.clipKey !== clipKey
          ) {
            const began = beginShortsPlay(playbackMarkRef.current, clipKey, Date.now())
            playbackMarkRef.current = began.mark
            trackShortsPlayStarted(clip, 'feed_shorts', {
              replay: began.replay,
            })
            if (began.replay) trackShortsReplayed(clip)
          }
        }
        setPlayingKey(playKey)
        setAutoplayBlocked(false)
        const span = Math.max(0.001, state.snippet.endSec - state.snippet.startSec)
        const pct = Math.min(1, Math.max(0, (state.currentTime - state.snippet.startSec) / span))
        if (playbackMarkRef.current?.clipKey === clipKey) {
          playbackMarkRef.current = updateShortsProgress(playbackMarkRef.current, pct)
        }
        setProgressPct(pct)
        if (!signedInRef.current && state.playing) {
          const played = anonPlayedKeysRef.current
          if (!played.has(playKey)) {
            played.add(playKey)
            setAnonPlaysCompleted(played.size)
          }
        }
      }
    })
  }, [applyShortsVolume, displayClips])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el || displayClips.length === 0) return
    const urls: string[] = []
    const current = displayClips[settledIndex]
    const next = displayClips[settledIndex + 1]
    if (current?.audioUrl && !isBlockedFeedShortsMediaUrl(current.audioUrl)) {
      urls.push(current.audioUrl)
    }
    if (next?.audioUrl && !isBlockedFeedShortsMediaUrl(next.audioUrl)) {
      urls.push(next.audioUrl)
    }
    if (urls.length) warmUrls(urls)
  }, [settledIndex, displayClips])

  useEffect(() => {
    const root = scrollerRef.current
    if (!root || displayClips.length === 0) return

    let settleTimer: ReturnType<typeof setTimeout> | undefined

    const onScroll = () => {
      if (!isScrollingRef.current) {
        isScrollingRef.current = true
        stop()
      }
      if (settleTimer) clearTimeout(settleTimer)
      settleTimer = setTimeout(commitSettledFromDom, 120)
    }

    const onScrollEnd = () => {
      if (settleTimer) clearTimeout(settleTimer)
      commitSettledFromDom()
    }

    root.addEventListener('scroll', onScroll, { passive: true })
    root.addEventListener('scrollend', onScrollEnd)
    commitSettledFromDom()
    return () => {
      root.removeEventListener('scroll', onScroll)
      root.removeEventListener('scrollend', onScrollEnd)
      if (settleTimer) clearTimeout(settleTimer)
    }
  }, [displayClips.length, commitSettledFromDom])

  useEffect(() => {
    if (!tabActive || autoplayBlocked || isScrollingRef.current) return
    if (settledIndex === lastAutoIndexRef.current) return
    const clip = displayClips[settledIndex]
    if (!clip?.audioUrl || isBlockedFeedShortsMediaUrl(clip.audioUrl)) return
    const clipKey = `${clip.songId}_${clip.lineId}`
    if (
      !signedIn
      && anonPlaysCompleted >= ANON_PLAYS_BEFORE_SIGNUP
      && !anonPlayedKeysRef.current.has(clipKey)
    ) {
      return
    }
    lastAutoIndexRef.current = settledIndex
    loopClipRef.current = clip
    userPausedRef.current = false
    setUserPaused(false)
    applyShortsVolume(soundOn)
    playLyricMomentShort(clip)
    const t = window.setTimeout(() => {
      const err = getAudioEngineState().error
      if (err?.includes('Play blocked')) setAutoplayBlocked(true)
    }, 400)
    return () => window.clearTimeout(t)
  }, [settledIndex, anonPlaysCompleted, applyShortsVolume, autoplayBlocked, displayClips, signedIn, soundOn, tabActive])

  const toggleMutePref = useCallback(() => {
    const next = !soundOn
    setSoundOn(next)
    persistShortsUnmutePref(next)
    applyShortsVolume(next)
  }, [applyShortsVolume, soundOn])

  const handleTapVideo = useCallback(() => {
    const clip = displayClips[settledIndex]
    if (!clip?.audioUrl) return
    const key = `${clip.songId}_${clip.lineId}`
    const state = getAudioEngineState()
    const onThisClip =
      state.snippet
      && state.songId === clip.songId
      && state.snippet.lineIndex === clip.lineId
    if (onThisClip && state.playing) {
      userPausedRef.current = true
      setUserPaused(true)
      togglePlayPause()
      return
    }
    if (onThisClip && !state.playing && userPausedRef.current) {
      userPausedRef.current = false
      setUserPaused(false)
      togglePlayPause()
      return
    }
    userPausedRef.current = false
    setUserPaused(false)
    setAutoplayBlocked(false)
    playClip(clip, true)
  }, [displayClips, playClip, settledIndex])

  const handleCenterPlay = useCallback(() => {
    const clip = displayClips[settledIndex]
    if (!clip) return
    if (
      !signedIn
      && anonPlaysCompleted >= ANON_PLAYS_BEFORE_SIGNUP
      && !anonPlayedKeysRef.current.has(`${clip.songId}_${clip.lineId}`)
    ) {
      onRequireSignIn()
      return
    }
    userPausedRef.current = false
    setUserPaused(false)
    setAutoplayBlocked(false)
    playClip(clip, true)
  }, [anonPlaysCompleted, displayClips, onRequireSignIn, playClip, settledIndex, signedIn])

  useEffect(() => {
    const root = scrollerRef.current
    if (!root || !tabActive) return

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return
      e.preventDefault()
      const layout = layoutRef.current
      if (!layout) return
      const idx = Math.round(root.scrollTop / layout.slideStridePx)
      scrollToShortIndex(idx + (e.deltaY > 0 ? 1 : -1), 'smooth')
    }

    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (
        t instanceof HTMLElement
        && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      ) {
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        scrollToShortIndex(settledIndexRef.current + 1)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        scrollToShortIndex(settledIndexRef.current - 1)
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault()
        handleTapVideo()
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        toggleMutePref()
      }
    }

    root.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    return () => {
      root.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
  }, [handleTapVideo, scrollToShortIndex, tabActive, toggleMutePref])

  if (loading) {
    return (
      <div className={`margo-feed-shorts-empty${emptyWithVibe}`}>
        <p className="margo-feed-shorts-empty__body">Loading clips…</p>
      </div>
    )
  }

  if (!meetsMinimum) {
    return (
      <div className={`margo-feed-shorts-empty${emptyWithVibe}`}>
        <p className="margo-feed-shorts-empty__title">Shorts coming soon</p>
        <p className="margo-feed-shorts-empty__body">
          We need a few more catalog songs with lyric moments before Shorts can go live here.
        </p>
      </div>
    )
  }

  const shellClass = `margo-feed-shorts-shell${withVibeClass}`

  return (
    <div className={shellClass}>
      <div ref={scrollerRef} className="margo-feed-shorts-pager">
      {displayClips.map((clip, index) => {
        const key = feedShortsClipStableKey(clip)
        const vibeLabel = emotionToVibeLabel(clip.vibes[0]) || clip.vibes[0] || null
        const isPlaying = playingKey === key
        const isSettled = index === settledIndex
        const look = pickShortsLook(clip.songId, clip.vibes[0], utcDay)
        const clipNeedsSignup =
          !signedIn
          && anonPlaysCompleted >= ANON_PLAYS_BEFORE_SIGNUP
          && !anonPlayedKeysRef.current.has(key)
        const showSignupOnPlay = clipNeedsSignup && isSettled
        const showCenterPlay =
          isSettled
          && !isPlaying
          && !showSignupOnPlay
          && (autoplayBlocked || userPaused)
        const slideProgress = isSettled && isPlaying ? progressPct : 0
        return (
          <FeedShortsSlide
            key={key}
            clip={clip}
            index={index}
            isSettled={isSettled}
            isPlaying={isPlaying}
            progressPct={slideProgress}
            atmosphereId={look.atmosphereId}
            stageThemeId={look.stageThemeId}
            vibeLabel={vibeLabel}
            reduceMotion={reduceMotion}
            showCenterPlay={showCenterPlay}
            showSignupOnPlay={showSignupOnPlay}
            soundOn={soundOn}
            desktopLayout={desktopLayout}
            onTapVideo={handleTapVideo}
            onToggleMute={toggleMutePref}
            onCenterPlay={handleCenterPlay}
            onSignup={onRequireSignIn}
            lyricAnimate={isSettled && tabActive && !reduceMotion}
          />
        )
      })}
      </div>
      {desktopLayout ? (
        <div className="margo-feed-shorts-arrows" aria-hidden={false}>
          <button
            type="button"
            className="margo-feed-shorts-arrow"
            aria-label="Previous Short"
            disabled={settledIndex <= 0}
            onClick={() => scrollToShortIndex(settledIndex - 1)}
          >
            <ChevronUpIcon size={22} color="currentColor" />
          </button>
          <button
            type="button"
            className="margo-feed-shorts-arrow"
            aria-label="Next Short"
            disabled={settledIndex >= displayClips.length - 1}
            onClick={() => scrollToShortIndex(settledIndex + 1)}
          >
            <ChevronDownIcon size={22} color="currentColor" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
