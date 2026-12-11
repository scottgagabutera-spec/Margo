'use client'

import {
  Activity,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type CSSProperties,
} from 'react'
import { flushSync } from 'react-dom'
import { usePathname, useRouter } from 'next/navigation'
import { usePrimaryTabSwipeGesture } from '@/hooks/usePrimaryTabSwipeGesture'
import { HubDeepNavSkeleton, PrimaryTabPaneSkeleton } from '@/components/margo-skeletons'
import type { FeedContentTab } from '@/lib/feed-content-tab'
import { syncFeedTopChromeFromScroll } from '@/hooks/useFeedTopChromeHide'
import { MARGO_HUB_DEEP_NAV_EVENT, type HubDeepNavDetail } from '@/lib/hub-deep-nav'
import { warmPrimaryTab } from '@/lib/primary-tab-prefetch'
import { MARGO_NAV_START } from '@/lib/margo-nav-intent'
import { resolvePrimaryTabBarSelection } from '@/lib/primary-tab-bar-selection'
import { clearHubOverlayRestore, peekHubOverlayRestore } from '@/lib/search-scope'
import {
  FEED_RETURN_STORAGE_KEY,
  applyFeedReturnHorizontals,
  captureFeedReturnFromDom,
  readFeedReturnSnapshot,
  type FeedReturnSnapshot,
} from '@/lib/margo-feed-return'
import { clearFeedReturnPending, persistFeedReturnBeforeLeave } from '@/lib/margo-feed-return'
import { restoreExactElementScroll } from '@/lib/margo-exact-scroll-restore'
import { writeScrollLive, flushScrollLive } from '@/lib/margo-scroll-live'
import {
  captureTabDepthKeepalive,
  isOwnProfileDepthPath,
  isTabDepthKeepalivePath,
  peekNewestDepthForTab,
  clearTabDepthKeepalive,
} from '@/lib/margo-depth-keepalive'
import { clearDiscoverDepth } from '@/lib/margo-discover-depth'
import { isFeedStackPath } from '@/lib/feed-stack-routes'
import {
  MARGO_FEED_STACK_PIN_EVENT,
  clearFeedStackPin,
  clearFeedStackScrollY,
  readFeedStackPinned,
  readFeedStackScrollY,
} from '@/lib/feed-stack-pin'

/**
 * Primary-tab keepalive + Activity + swipe strip.
 *
 * Paint is owned by the last user/swipe intent (`paintedTab`), not by
 * `usePathname()`. Next.js can commit older in-flight router.push calls
 * out of order; those must not change which pane is visible. Pathname is
 * confirmation (stop the in-flight spinner) and is followed only on
 * popstate or when leaving the primary-tab surface.
 *
 * Tab taps: if the pane is cached, paint it immediately and router.push in
 * the background. Uncached destinations show a skeleton until the matching
 * route commits, then seed the cache (never from a stale fallback).
 *
 * Peek does not flip isTabActive (Realtime stays off until the painted
 * destination is the active tab).
 */

export type PrimaryTabId = 'feed' | 'discover' | 'compose' | 'you'
export type PrimaryTabPeekDir = 'prev' | 'next'

const SCROLL_STORAGE_KEY = 'margo-primary-tab-scroll'
const FEED_RESUME_KEY = FEED_RETURN_STORAGE_KEY
const FEED_RESUME_MAX_MS = 12 * 60 * 60 * 1000

function normalizeTabPath(pathname: string | null | undefined): string {
  if (!pathname) return ''
  let path = pathname.split('?')[0]
  try {
    path = decodeURIComponent(path)
  } catch {
    /* keep raw */
  }
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  return path
}

export function resolvePrimaryTabId(
  pathname: string | null,
  ownProfileHref: string | null
): PrimaryTabId | null {
  const path = normalizeTabPath(pathname)
  if (path === '/feed') return 'feed'
  if (path === '/discover') return 'discover'
  if (path === '/compose') return 'compose'
  if (path === '/you') return 'you'
  const own = normalizeTabPath(ownProfileHref)
  if (own && own !== '/you' && path.toLowerCase() === own.toLowerCase()) return 'you'
  return null
}

/** Active primary pane scroll element, if any. */
export function getActivePrimaryScrollEl(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.querySelector<HTMLElement>(
    '[data-margo-primary-tab][data-margo-primary-tab-active="1"]'
  )
}

export function getPrimaryTabPaneEl(id: PrimaryTabId): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.querySelector<HTMLElement>(
    `[data-margo-primary-tab="${id}"][data-margo-primary-tab-shown="1"]`,
  )
}

function feedSectorScrollEl(pane: HTMLElement): HTMLElement {
  const active = pane.querySelector<HTMLElement>('[data-margo-feed-subtab-pane-active="1"]')
  if (!active) return pane
  if (active.getAttribute('data-margo-feed-subtab') === 'shorts') {
    const pager = active.querySelector<HTMLElement>('.margo-feed-shorts-pager')
    if (pager) return pager
  }
  return active
}

/** Feed Lyrics/Memories/Shorts scrollers — attach persist listeners here, not the outer pane. */
function feedScrollSurfaces(pane: HTMLElement): HTMLElement[] {
  const sectors = pane.querySelectorAll<HTMLElement>('[data-margo-feed-subtab]')
  if (sectors.length === 0) return [feedSectorScrollEl(pane)]
  const out: HTMLElement[] = []
  sectors.forEach((sector) => {
    if (sector.getAttribute('data-margo-feed-subtab') === 'shorts') {
      const pager = sector.querySelector<HTMLElement>('.margo-feed-shorts-pager')
      out.push(pager ?? sector)
    } else {
      out.push(sector)
    }
  })
  return out
}

function paneScrollSurfaces(tabId: PrimaryTabId, pane: HTMLElement): HTMLElement[] {
  if (tabId === 'feed') return feedScrollSurfaces(pane)
  return [pane]
}

/** Read scroll position from the active pane, else the window. */
export function readActiveScrollTop(): number {
  const el = getActivePrimaryScrollEl()
  if (el) {
    if (el.getAttribute('data-margo-primary-tab') === 'feed') {
      return feedSectorScrollEl(el).scrollTop
    }
    return el.scrollTop
  }
  if (typeof window === 'undefined') return 0
  return window.scrollY || document.documentElement.scrollTop || 0
}

/** Scroll the active pane (or window fallback). */
export function scrollActiveTo(top: number, behavior: ScrollBehavior = 'auto') {
  const el = getActivePrimaryScrollEl()
  if (el) {
    if (el.getAttribute('data-margo-primary-tab') === 'feed') {
      const sector = feedSectorScrollEl(el)
      sector.scrollTo({ top, behavior })
      if (top === 0) alignFeedPrimaryFrozenScroll(0)
      return
    }
    el.scrollTo({ top, behavior })
    return
  }
  if (typeof window !== 'undefined') {
    window.scrollTo({ top, behavior })
  }
}

function readFeedResume(): FeedReturnSnapshot | undefined {
  try {
    const raw = localStorage.getItem(FEED_RESUME_KEY)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as FeedReturnSnapshot
    if (typeof parsed.y !== 'number' || typeof parsed.at !== 'number') return undefined
    if (Date.now() - parsed.at > FEED_RESUME_MAX_MS) return undefined
    return parsed
  } catch {
    return undefined
  }
}

function writeFeedResume(y: number, anchorId?: string | null) {
  try {
    const prev = readFeedResume()
    const dom = captureFeedReturnFromDom(prev?.tab)
    const payload: FeedReturnSnapshot = {
      y,
      anchorId: anchorId === undefined ? (prev?.anchorId ?? null) : anchorId,
      at: Date.now(),
      tab: prev?.tab ?? dom.tab,
      memoriesRowX: prev?.memoriesRowX ?? dom.memoriesRowX,
      shortsStripX: prev?.shortsStripX ?? dom.shortsStripX,
      shortsAt: prev?.shortsAt ?? dom.shortsAt,
      href: prev?.href ?? dom.href,
    }
    localStorage.setItem(FEED_RESUME_KEY, JSON.stringify(payload))
  } catch {
    /* private mode */
  }
}

function anchorIdFromFeedCard(card: Element | null): string | null {
  if (!(card instanceof HTMLElement)) return null
  if (!card.id.startsWith('feed-post-')) return null
  return card.id.slice('feed-post-'.length)
}

function findFeedAnchorId(pane: HTMLElement): string | null {
  const panels = pane.querySelectorAll('.margo-post-card__lb-panel')
  if (panels.length > 0) {
    const active = document.activeElement
    let panel: Element | null = null
    if (active instanceof Node) {
      for (const candidate of panels) {
        if (candidate.contains(active)) {
          panel = candidate
          break
        }
      }
    }
    if (!panel) {
      const navLine = pane.getBoundingClientRect().top + 72
      let bestDist = Number.POSITIVE_INFINITY
      for (const candidate of panels) {
        const dist = Math.abs(candidate.getBoundingClientRect().top - navLine)
        if (dist < bestDist) {
          bestDist = dist
          panel = candidate
        }
      }
    }
    const openId = panel ? anchorIdFromFeedCard(panel.closest('[id^="feed-post-"]')) : null
    if (openId) return openId
  }

  const paneTop = pane.getBoundingClientRect().top
  const nodes = pane.querySelectorAll('[id^="feed-post-"]')
  for (const node of nodes) {
    const r = node.getBoundingClientRect()
    if (r.bottom > paneTop + 72) {
      return node.id.slice('feed-post-'.length)
    }
  }
  return null
}

function readStoredScrollMap(): Partial<Record<PrimaryTabId, number>> {
  let map: Partial<Record<PrimaryTabId, number>> = {}
  try {
    const raw = sessionStorage.getItem(SCROLL_STORAGE_KEY)
    if (raw) map = JSON.parse(raw) as Partial<Record<PrimaryTabId, number>>
  } catch {
    map = {}
  }
  if (map.feed == null) {
    const resume = readFeedResume()
    if (resume) map.feed = resume.y
  }
  return map
}

function writeStoredScrollMap(map: Partial<Record<PrimaryTabId, number>>) {
  try {
    sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* private mode */
  }
}

let frozenScrollLive: Partial<Record<PrimaryTabId, number>> = {}

function persistScroll(
  frozen: Partial<Record<PrimaryTabId, number>>,
  id: PrimaryTabId,
  y: number,
  anchorId?: string | null,
) {
  if (id === 'feed') {
    const prev = readFeedResume()
    const nextAnchor = anchorId === undefined ? (prev?.anchorId ?? null) : anchorId
    // Skeleton / hidden pane often reports y=0 with no post nodes, and a
    // programmatic scroll-to-top (opening Memories/Shorts) reports y=0 too.
    // Do not clobber a real resume. Explicit clear passes anchorId null.
    const keepResume = y < 1 && anchorId !== null && !!prev && (prev.y >= 1 || !!prev.anchorId)
    if (keepResume) {
      frozen[id] = prev.y
      frozenScrollLive = frozen
      const map = readStoredScrollMap()
      map[id] = prev.y
      writeStoredScrollMap(map)
      return
    }
    frozen[id] = y
    frozenScrollLive = frozen
    const map = readStoredScrollMap()
    map[id] = y
    writeStoredScrollMap(map)
    writeFeedResume(y, nextAnchor)
    return
  }

  frozen[id] = y
  frozenScrollLive = frozen
  const map = readStoredScrollMap()
  map[id] = y
  writeStoredScrollMap(map)
}

function feedAnchorFromPane(el: HTMLElement): string | undefined {
  return findFeedAnchorId(el) || undefined
}

/** Snapshot the active pane before navigating to a post / other screen. */
export function persistActivePrimaryScroll() {
  const el = getActivePrimaryScrollEl()
  if (!el) return
  const id = el.getAttribute('data-margo-primary-tab') as PrimaryTabId | null
  if (!id) return
  const scrollY = id === 'feed' ? feedSectorScrollEl(el).scrollTop : el.scrollTop
  if (id === 'feed') {
    const dom = captureFeedReturnFromDom()
    writeFeedResume(scrollY, feedAnchorFromPane(el) ?? null)
    try {
      const prev = readFeedResume()
      if (prev) {
        localStorage.setItem(
          FEED_RESUME_KEY,
          JSON.stringify({
            ...prev,
            ...dom,
            y: scrollY,
            anchorId: feedAnchorFromPane(el) ?? prev.anchorId ?? null,
            at: Date.now(),
          } satisfies FeedReturnSnapshot),
        )
      }
    } catch {
      /* */
    }
  }
  persistScroll(
    frozenScrollLive,
    id,
    scrollY,
    id === 'feed' ? feedAnchorFromPane(el) : undefined,
  )
}

/** After posting, land at the top of Feed — not the previous mid-scroll. */
export function clearPrimaryTabScroll(id: PrimaryTabId) {
  persistScroll(frozenScrollLive, id, 0, null)
}

/** Align session frozen scroll with the feed resume written at exit/overlay open. */
export function alignFeedPrimaryFrozenScroll(y: number) {
  frozenScrollLive.feed = y
  const map = readStoredScrollMap()
  map.feed = y
  writeStoredScrollMap(map)
}

export type PrimaryScrollRestore = {
  applied: boolean
  anchored: boolean
  waitingForAnchor: boolean
}

const SCROLL_RESTORE_NONE: PrimaryScrollRestore = {
  applied: false,
  anchored: false,
  waitingForAnchor: false,
}

function feedContentTabFromDocument(): FeedContentTab {
  const tab = document.documentElement.getAttribute('data-margo-feed-content-tab')
  if (tab === 'memories' || tab === 'echoes' || tab === 'shorts' || tab === 'lyrics') return tab
  return 'lyrics'
}

/** Re-apply stored pane scroll after list content remounts (skeleton → posts). */
export function restoreActivePrimaryScroll(): PrimaryScrollRestore {
  const el = getActivePrimaryScrollEl()
  if (!el) return SCROLL_RESTORE_NONE
  const id = el.getAttribute('data-margo-primary-tab') as PrimaryTabId | null
  if (!id) return SCROLL_RESTORE_NONE
  if (id === 'feed') {
    const surface = feedSectorScrollEl(el)
    const resume = readFeedResume()
    if (resume) {
      if (resume.anchorId) {
        const node = document.getElementById('feed-post-' + resume.anchorId)
        if (node && el.contains(node)) {
          const delta = node.getBoundingClientRect().top - surface.getBoundingClientRect().top
          surface.scrollTop += delta
          alignFeedPrimaryFrozenScroll(surface.scrollTop)
          syncFeedTopChromeFromScroll(feedContentTabFromDocument())
          return { applied: true, anchored: true, waitingForAnchor: false }
        }
        if (Math.abs(surface.scrollTop - resume.y) > 1) surface.scrollTop = resume.y
        alignFeedPrimaryFrozenScroll(resume.y)
        syncFeedTopChromeFromScroll(feedContentTabFromDocument())
        return { applied: true, anchored: false, waitingForAnchor: false }
      }
      if (Math.abs(surface.scrollTop - resume.y) > 1) surface.scrollTop = resume.y
      alignFeedPrimaryFrozenScroll(resume.y)
      if (resume.memoriesRowX > 0) {
        const row = el.querySelector('.margo-feed-memories-row__scroller')
        if (row instanceof HTMLElement) row.scrollLeft = resume.memoriesRowX
      }
      if (resume.shortsStripX > 0) {
        const strip = el.querySelector('.margo-feed-shorts-strip__row')
        if (strip instanceof HTMLElement) strip.scrollLeft = resume.shortsStripX
      }
      syncFeedTopChromeFromScroll(feedContentTabFromDocument())
      return { applied: true, anchored: false, waitingForAnchor: false }
    }
  }
  const target = frozenScrollLive[id] ?? readStoredScrollMap()[id]
  if (target == null || target < 1) return SCROLL_RESTORE_NONE
  if (Math.abs(el.scrollTop - target) > 1) {
    el.scrollTop = target
  }
  return { applied: true, anchored: false, waitingForAnchor: false }
}

function isModifiedClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
}

/** Gold flash so a tap always paints, even when the route commit is instant. */
const TAB_ACK_MS = 160
/** Spinner only if the destination is still in-flight after this delay. */
const TAB_RING_DELAY_MS = 90

/**
 * Last pointerdown on any primary-tab link. A delayed click from an earlier
 * tap must not router.push after a newer tap has already painted.
 */
let lastTabPointerSeq = 0

interface PrimaryTabContextValue {
  activeTab: PrimaryTabId | null
  /** Fixed chrome uses this path while a deep-nav skeleton is visible. */
  deepNavPaintPath: string | null
  /** Instant tab-bar target: painted → acked → route (Hub uses its own slot). */
  barTab: PrimaryTabId | null
  /** Gold selection for the mobile tab bar (never pathname fallback while a tap is in flight). */
  selectionTab: PrimaryTabId | null
  paintedTab: PrimaryTabId | null
  ackedTab: PrimaryTabId | null
  routeTab: PrimaryTabId | null
  peekTab: PrimaryTabId | null
  pendingTab: PrimaryTabId | null
  isOnPrimaryTab: boolean
  /** True for the painted destination (optimistic or committed) — never peek-only. */
  isTabActive: (id: PrimaryTabId) => boolean
  /** True while the tap is acknowledged (gold), including instant cached switches. */
  isTabAcked: (id: PrimaryTabId) => boolean
  /** True while in-flight long enough to show a spinner — not a 1-frame flicker. */
  isTabPending: (id: PrimaryTabId) => boolean
  hasCachedTab: (id: PrimaryTabId) => boolean
  acknowledgePrimaryTab: (id: PrimaryTabId) => void
  navigatePrimaryTab: (href: string, event?: MouseEvent<HTMLAnchorElement>, tabHint?: PrimaryTabId) => boolean
  beginPeek: (id: PrimaryTabId, dir: PrimaryTabPeekDir) => boolean
  setStripOffset: (px: number) => void
  endPeek: () => void
}

const PrimaryTabContext = createContext<PrimaryTabContextValue>({
  activeTab: null,
  deepNavPaintPath: null,
  barTab: null,
  selectionTab: null,
  paintedTab: null,
  ackedTab: null,
  routeTab: null,
  peekTab: null,
  pendingTab: null,
  isTabActive: () => false,
  isTabAcked: () => false,
  isTabPending: () => false,
  isOnPrimaryTab: false,
  hasCachedTab: () => false,
  acknowledgePrimaryTab: () => {},
  navigatePrimaryTab: () => false,
  beginPeek: () => false,
  setStripOffset: () => {},
  endPeek: () => {},
})

export function usePrimaryTab() {
  return useContext(PrimaryTabContext)
}

/** Warm + optimistic navigate for primary-tab <Link>s (mobile bar + desktop nav). */
export function usePrimaryTabLinkProps(href: string, tabId?: PrimaryTabId) {
  const { navigatePrimaryTab, acknowledgePrimaryTab, isTabPending, isTabAcked } = usePrimaryTab()
  const pending = !!tabId && isTabPending(tabId)
  const acked = !!tabId && isTabAcked(tabId)
  const warm = () => warmPrimaryTab(href)
  const pointerSeqRef = useRef(0)
  const navigatedSeqRef = useRef(0)
  return {
    onPointerEnter: warm,
    onPointerDown: (event: PointerEvent<HTMLAnchorElement>) => {
      if (tabId && typeof document !== 'undefined') {
        document.querySelector('.margo-mobile-tabbar')?.setAttribute('data-margo-tab-selection', tabId)
      }
      warm()
      if (!tabId) return
      if (event.button !== 0 && event.pointerType === 'mouse') return
      lastTabPointerSeq += 1
      pointerSeqRef.current = lastTabPointerSeq
      closeHubOverlay()
      acknowledgePrimaryTab(tabId)
      const ok = navigatePrimaryTab(href, undefined, tabId)
      if (ok) navigatedSeqRef.current = pointerSeqRef.current
    },
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (isModifiedClick(e)) return
      e.preventDefault()
      if (typeof e.nativeEvent.stopImmediatePropagation === 'function') {
        e.nativeEvent.stopImmediatePropagation()
      }
      // Pointerdown already navigated this tap, or a newer tab tap won.
      if (
        pointerSeqRef.current !== 0 &&
        pointerSeqRef.current <= lastTabPointerSeq &&
        navigatedSeqRef.current === pointerSeqRef.current
      ) {
        return
      }
      navigatePrimaryTab(href, e, tabId)
    },
    'aria-busy': pending || acked || undefined,
  }
}

interface PrimaryTabShellProps {
  children: ReactNode
  ownProfileHref: string | null
  enableSwipeGesture?: boolean
  /** Nav / tab bar — must sit inside this provider for optimistic clicks. */
  chrome?: ReactNode
  /** Pre-mount the You pane so the first tap is a cache hit, like Feed. */
  youPane?: ReactNode
  /** Bust you-pane cache when identity username changes (see compose tab). */
  youPaneCacheKey?: string | null
}

/** Hub overlay listens for this so it closes in the same turn as a tab paint. */
export const MARGO_CLOSE_HUB_EVENT = 'margo:close-hub'

/** Hub tiles / depth links: drop keepalive paint before the route commits. */
export const MARGO_LEAVE_PRIMARY_TABS_EVENT = 'margo:leave-primary-tabs'

function closeHubOverlay() {
  if (typeof window === 'undefined') return
  clearHubOverlayRestore()
  window.dispatchEvent(new Event(MARGO_CLOSE_HUB_EVENT))
}

export function leavePrimaryTabSurface() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(MARGO_LEAVE_PRIMARY_TABS_EVENT))
}

/** Drop keepalive paint before /signin so the auth screen is not covered by Feed. */
export function prepareSignInTabNavigation() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(MARGO_PREPARE_SIGNIN_TAB_EVENT))
}

export const MARGO_PREPARE_SIGNIN_TAB_EVENT = 'margo:prepare-signin-tab'

const paneStyle = (
  painted: boolean,
  isCommittedActive: boolean,
  show: boolean,
): CSSProperties => ({
  position: 'fixed',
  inset: 0,
  overflowY: 'auto',
  overflowX: 'hidden',
  WebkitOverflowScrolling: 'touch',
  overscrollBehaviorY: 'contain',
  overscrollBehaviorX: 'none',
  overflowAnchor: 'none',
  boxSizing: 'border-box',
  touchAction: 'pan-y',
  background: 'var(--bg)',
  pointerEvents: isCommittedActive ? 'auto' : 'none',
  zIndex: isCommittedActive ? 2 : painted ? 1 : 0,
  // Hide the pane element itself. Activity mode="hidden" is not enough:
  // these nodes are position:fixed, and WebKit can still paint them through
  // a hidden ancestor. Never unhide every cached pane just because we
  // entered a primary surface — that is what flashed Feed under You.
  visibility: show ? 'visible' : 'hidden',
  opacity: show ? 1 : 0,
})

export function PrimaryTabShell({
  children,
  ownProfileHref,
  enableSwipeGesture = false,
  chrome,
  youPane,
  youPaneCacheKey = null,
}: PrimaryTabShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const routeTab = resolvePrimaryTabId(pathname, ownProfileHref)
  // Last user/swipe intent. This is the paint source — never fall back to a
  // stale usePathname() after a later tap. Cleared only on popstate or when
  // leaving the primary-tab surface (post, settings, sign-in, …).
  const [paintedTab, setPaintedTab] = useState<PrimaryTabId | null>(null)
  const [deepNavHref, setDeepNavHref] = useState<string | null>(null)
  const deepNavHrefRef = useRef<string | null>(null)
  const [hubRestorePending, setHubRestorePending] = useState(false)
  const [navPending, setNavPending] = useState(false)
  const [ackedTab, setAckedTab] = useState<PrimaryTabId | null>(null)
  const [ringTab, setRingTab] = useState<PrimaryTabId | null>(null)
  const paintedTabRef = useRef<PrimaryTabId | null>(null)
  const intentHrefRef = useRef<string | null>(null)
  const intentGenRef = useRef(0)
  const reassertedGenRef = useRef(0)
  const trustRouteRef = useRef(false)
  const ackClearRef = useRef<number | null>(null)
  const cacheRef = useRef(new Map<PrimaryTabId, ReactNode>())
  const paneElsRef = useRef(new Map<PrimaryTabId, HTMLElement | null>())
  const prevTabRef = useRef<PrimaryTabId | null>(null)
  const frozenScrollRef = useRef(frozenScrollLive)
  const peekMetaRef = useRef<{ id: PrimaryTabId; dir: PrimaryTabPeekDir } | null>(null)
  const stripOffsetRef = useRef(0)
  const [, setCacheVersion] = useState(0)
  const [peekTab, setPeekTabState] = useState<PrimaryTabId | null>(null)
  const [feedStackPinned, setFeedStackPinned] = useState(false)
  const [tabDepthOverlay, setTabDepthOverlay] = useState<{
    path: string
    primaryTab: PrimaryTabId
    node: ReactNode
  } | null>(null)
  const childrenRef = useRef(children)
  childrenRef.current = children

  const intentDeepPath = deepNavHref ? normalizeTabPath(deepNavHref) : ''
  const currentPath = normalizeTabPath(pathname)
  const deepNavInFlight =
    !!intentDeepPath && currentPath.toLowerCase() !== intentDeepPath.toLowerCase()
  const deepNavPaintPath = deepNavInFlight && deepNavHref ? normalizeTabPath(deepNavHref) : null
  const feedStackOverlay = feedStackPinned && isFeedStackPath(currentPath)
  const suppressKeepalive =
    (deepNavInFlight || (deepNavHref !== null && routeTab !== null)) && !feedStackOverlay

  const activeTab = feedStackOverlay
    ? 'feed'
    : suppressKeepalive
      ? null
      : paintedTab ?? ackedTab ?? routeTab
  const barTab = feedStackOverlay
    ? 'feed'
    : suppressKeepalive
      ? null
      : paintedTab ?? ackedTab ?? routeTab
  const onPrimarySurface =
    !suppressKeepalive &&
    (routeTab !== null || paintedTab !== null || ackedTab !== null || feedStackOverlay)

  const activeTabRef = useRef<PrimaryTabId | null>(activeTab)
  activeTabRef.current = activeTab
  paintedTabRef.current = paintedTab
  deepNavHrefRef.current = deepNavHref

  // Seed cache only after the App Router has committed the painted tab, so we
  // never freeze a loading fallback — or children from a stale in-flight route.
  if (
    routeTab &&
    (!paintedTab || paintedTab === routeTab) &&
    !cacheRef.current.has(routeTab)
  ) {
    cacheRef.current.set(routeTab, children)
  }

  // Keep You pane in sync with identity (never freeze a pre-username skeleton).
  if (youPane && ownProfileHref) {
    if (cacheRef.current.get('you') !== youPane) {
      cacheRef.current.set('you', youPane)
      setCacheVersion((v) => v + 1)
    }
  }

  const youPaneCacheKeyRef = useRef<string | null>(null)
  useEffect(() => {
    const key = youPaneCacheKey ?? ''
    if (youPaneCacheKeyRef.current !== null && youPaneCacheKeyRef.current !== key) {
      if (cacheRef.current.has('you')) {
        cacheRef.current.delete('you')
        paneElsRef.current.delete('you')
        delete frozenScrollRef.current.you
        const map = readStoredScrollMap()
        delete map.you
        writeStoredScrollMap(map)
        setCacheVersion((v) => v + 1)
      }
    }
    youPaneCacheKeyRef.current = key
  }, [youPaneCacheKey])

  useEffect(() => {
    const onPop = () => {
      trustRouteRef.current = true
      intentHrefRef.current = null
      intentGenRef.current += 1
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const syncPin = () => {
      setFeedStackPinned(readFeedStackPinned())
    }
    syncPin()
    const onPin = () => {
      setFeedStackPinned(true)
      paintedTabRef.current = 'feed'
      setPaintedTab('feed')
    }
    window.addEventListener(MARGO_FEED_STACK_PIN_EVENT, onPin)
    return () => window.removeEventListener(MARGO_FEED_STACK_PIN_EVENT, onPin)
  }, [])

  useLayoutEffect(() => {
    const path = normalizeTabPath(pathname)
    if (path === '/feed') {
      const snap = readFeedReturnSnapshot()
      const pinnedY = readFeedStackScrollY()
      const scroller = document.querySelector('[data-margo-primary-tab="feed"]')
      if (scroller instanceof HTMLElement) {
        const y = snap?.y ?? pinnedY ?? 0
        if (Math.abs(scroller.scrollTop - y) > 1) {
          scroller.scrollTop = y
          requestAnimationFrame(() => {
            if (Math.abs(scroller.scrollTop - y) > 1) scroller.scrollTop = y
            alignFeedPrimaryFrozenScroll(y)
            clearFeedStackScrollY()
          })
        } else {
          alignFeedPrimaryFrozenScroll(y)
          clearFeedStackScrollY()
        }
      } else {
        clearFeedStackScrollY()
      }
      if (snap) applyFeedReturnHorizontals(snap)
      clearFeedStackPin()
      setFeedStackPinned(false)
      return
    }
    if (!isFeedStackPath(path)) {
      clearFeedStackPin()
      setFeedStackPinned(false)
    }
  }, [pathname])

  const clearKeepalivePaintSync = useCallback(() => {
    const clear = () => {
      paintedTabRef.current = null
      setPaintedTab(null)
      setNavPending(false)
      setAckedTab(null)
      setRingTab(null)
    }
    try {
      flushSync(clear)
    } catch {
      clear()
    }
  }, [])

  const clearPaintedTabSync = useCallback(() => {
    intentHrefRef.current = null
    intentGenRef.current += 1
    clearKeepalivePaintSync()
  }, [clearKeepalivePaintSync])

  useEffect(() => {
    const onLeavePrimary = () => {
      clearPaintedTabSync()
    }
    window.addEventListener(MARGO_LEAVE_PRIMARY_TABS_EVENT, onLeavePrimary)
    return () => window.removeEventListener(MARGO_LEAVE_PRIMARY_TABS_EVENT, onLeavePrimary)
  }, [clearPaintedTabSync])

  const prevPathForSigninRef = useRef<string | null>(null)
  useLayoutEffect(() => {
    const path = normalizeTabPath(pathname)
    const prev = prevPathForSigninRef.current
    prevPathForSigninRef.current = path
    if (path !== '/signin') return
    if (prev === '/signin') return
    clearKeepalivePaintSync()
  }, [pathname, clearKeepalivePaintSync])

  useEffect(() => {
    const onDeepNav = (event: Event) => {
      const href = (event as CustomEvent<HubDeepNavDetail>).detail?.href
      if (!href) return
      const apply = () => setDeepNavHref(href)
      try {
        flushSync(apply)
      } catch {
        apply()
      }
    }
    window.addEventListener(MARGO_HUB_DEEP_NAV_EVENT, onDeepNav)
    return () => window.removeEventListener(MARGO_HUB_DEEP_NAV_EVENT, onDeepNav)
  }, [])

  useLayoutEffect(() => {
    if (!deepNavHref) return
    const intent = normalizeTabPath(deepNavHref)
    if (currentPath.toLowerCase() === intent.toLowerCase()) {
      setDeepNavHref(null)
    }
  }, [currentPath, deepNavHref])

  useLayoutEffect(() => {
    if (routeTab !== 'feed') {
      if (hubRestorePending) setHubRestorePending(false)
      return
    }
    const hubQuery =
      typeof window !== 'undefined'
      && new URLSearchParams(window.location.search).get('hub') === '1'
    if (hubQuery || peekHubOverlayRestore()) {
      setHubRestorePending(true)
    }
  }, [routeTab, pathname, hubRestorePending])

  useEffect(() => {
    if (!hubRestorePending) return
    const onHubOpened = () => setHubRestorePending(false)
    window.addEventListener('margo:hub-overlay-open', onHubOpened)
    const t = window.setTimeout(() => setHubRestorePending(false), 400)
    return () => {
      window.removeEventListener('margo:hub-overlay-open', onHubOpened)
      window.clearTimeout(t)
    }
  }, [hubRestorePending])

  useLayoutEffect(() => {
    if (trustRouteRef.current) {
      trustRouteRef.current = false
      paintedTabRef.current = routeTab
      intentHrefRef.current = null
      setPaintedTab(routeTab)
      setNavPending(false)
      return
    }

    if (paintedTab && routeTab === paintedTab) {
      intentHrefRef.current = null
      setNavPending(false)
      return
    }

    if (paintedTab && routeTab && routeTab !== paintedTab) {
      // Late commit of an older router.push (Feed → Discover → You, then /feed
      // resolves). Keep painting the last tap; re-assert the intent once.
      const intent = intentHrefRef.current
      if (intent && reassertedGenRef.current !== intentGenRef.current) {
        reassertedGenRef.current = intentGenRef.current
        router.replace(intent)
      }
      return
    }

    if (feedStackOverlay) return
    if (routeTab !== null) return
    if (!paintedTabRef.current) return
    const intentPath = normalizeTabPath(intentHrefRef.current)
    const path = normalizeTabPath(pathname)
    if (intentPath && path.toLowerCase() === intentPath.toLowerCase()) return
    if (intentPath) {
      const intentTab = resolvePrimaryTabId(intentPath, ownProfileHref)
      if (intentTab && paintedTabRef.current === intentTab) return
    }
    if (
      paintedTabRef.current === 'you' &&
      path.toLowerCase().startsWith('/profile/')
    ) {
      const own = normalizeTabPath(ownProfileHref)
      if (!own || path.toLowerCase() === own.toLowerCase()) return
    }
    paintedTabRef.current = null
    intentHrefRef.current = null
    setPaintedTab(null)
    setNavPending(false)
  }, [routeTab, paintedTab, pathname, router, ownProfileHref, feedStackOverlay])

  const applyStripTransforms = useCallback(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 0
    const off = stripOffsetRef.current
    const peek = peekMetaRef.current
    const active = activeTabRef.current

    for (const [id, el] of paneElsRef.current) {
      if (!el) continue
      if (active && id === active) {
        if (!peek && off === 0) {
          el.style.transform = ''
          el.style.willChange = ''
        } else {
          el.style.transform = 'translate3d(' + off + 'px,0,0)'
          el.style.willChange = 'transform'
        }
        continue
      }
      if (peek && id === peek.id) {
        const base = peek.dir === 'next' ? w : -w
        el.style.transform = 'translate3d(' + (off + base) + 'px,0,0)'
        el.style.willChange = 'transform'
        continue
      }
      el.style.transform = ''
      el.style.willChange = ''
    }
  }, [])

  const endPeek = useCallback(() => {
    peekMetaRef.current = null
    stripOffsetRef.current = 0
    setPeekTabState(null)
    for (const el of paneElsRef.current.values()) {
      if (!el) continue
      el.style.transform = ''
      el.style.willChange = ''
    }
  }, [])

  const beginPeek = useCallback(
    (id: PrimaryTabId, dir: PrimaryTabPeekDir) => {
      if (!cacheRef.current.has(id)) return false
      if (id === activeTabRef.current) return false
      peekMetaRef.current = { id, dir }
      setPeekTabState(id)
      applyStripTransforms()
      return true
    },
    [applyStripTransforms]
  )

  const setStripOffset = useCallback(
    (px: number) => {
      stripOffsetRef.current = px
      applyStripTransforms()
    },
    [applyStripTransforms]
  )

  const hasCachedTab = useCallback((id: PrimaryTabId) => cacheRef.current.has(id), [])

  const acknowledgePrimaryTab = useCallback((id: PrimaryTabId) => {
    const ack = () => {
      setAckedTab(id)
    }
    try {
      flushSync(ack)
    } catch {
      ack()
    }
    if (typeof document !== 'undefined') {
      document.querySelector('.margo-mobile-tabbar')?.setAttribute('data-margo-tab-selection', id)
    }
    if (ackClearRef.current != null) window.clearTimeout(ackClearRef.current)
    ackClearRef.current = null
  }, [])

  // Gold stays for the whole in-flight switch. A 160ms flash alone looks like a dead tap
  // when the first preview route is still compiling.
  useEffect(() => {
    if (navPending) return
    if (!ackedTab) return
    ackClearRef.current = window.setTimeout(() => {
      setAckedTab(null)
      ackClearRef.current = null
    }, TAB_ACK_MS)
    return () => {
      if (ackClearRef.current != null) window.clearTimeout(ackClearRef.current)
    }
  }, [navPending, ackedTab])

  useEffect(() => {
    const warmAll = () => {
      warmPrimaryTab('/feed')
      warmPrimaryTab('/discover')
      warmPrimaryTab('/you')
      router.prefetch('/feed')
      router.prefetch('/discover')
      router.prefetch('/compose')
      router.prefetch('/you')
    }
    const idle = typeof window.requestIdleCallback === 'function'
    const handle = idle
      ? window.requestIdleCallback(warmAll, { timeout: 1800 })
      : window.setTimeout(warmAll, 400)
    return () => {
      if (idle) window.cancelIdleCallback(handle as number)
      else window.clearTimeout(handle as number)
    }
  }, [router])

  useEffect(() => {
    if (!navPending || !paintedTab) {
      setRingTab(null)
      return
    }
    const id = paintedTab
    const t = window.setTimeout(() => {
      if (paintedTabRef.current === id) setRingTab(id)
    }, TAB_RING_DELAY_MS)
    return () => window.clearTimeout(t)
  }, [navPending, paintedTab])

  useLayoutEffect(() => {
    if (navPending) return
    if (!paintedTab || !routeTab) return
    if (paintedTab === routeTab) {
      if (ackedTab && ackedTab !== routeTab) setAckedTab(null)
      return
    }
    paintedTabRef.current = routeTab
    intentHrefRef.current = null
    setPaintedTab(routeTab)
    setAckedTab(null)
    setNavPending(false)
  }, [navPending, paintedTab, routeTab, ackedTab])

  const selectionTab = useMemo(() => {
    if (deepNavPaintPath) return null
    return resolvePrimaryTabBarSelection({ hubOpen: false, paintedTab, ackedTab, routeTab })
  }, [deepNavPaintPath, paintedTab, ackedTab, routeTab])

  const navigatePrimaryTab = useCallback((href: string, event?: MouseEvent<HTMLAnchorElement>, tabHint?: PrimaryTabId) => {
    if (event && isModifiedClick(event)) return false
    const path = normalizeTabPath(href)
    const id = resolvePrimaryTabId(path, ownProfileHref) ?? tabHint ?? null
    if (!id) return false
    event?.preventDefault()
    closeHubOverlay()
    acknowledgePrimaryTab(id)
    if (id === 'compose' && href.includes('?')) {
      cacheRef.current.delete('compose')
      setCacheVersion(v => v + 1)
    }
    // Reselect only when this tab is already painted and committed.
    if (
      id === routeTab &&
      !href.includes('?') &&
      (paintedTabRef.current == null || paintedTabRef.current === id)
    ) {
      const commitReselect = () => {
        paintedTabRef.current = id
        setPaintedTab(id)
        setNavPending(false)
      }
      try {
        flushSync(commitReselect)
      } catch {
        commitReselect()
      }
      const y = readActiveScrollTop()
      if (y > 24) {
        scrollActiveTo(0, 'smooth')
      } else if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('margo:primary-tab-reselect', { detail: { id } }))
      }
      return true
    }
    endPeek()
    intentGenRef.current += 1
    let pushHref: string | null = href
    const leaving = activeTabRef.current
    const curPath = normalizeTabPath(pathname)
    if (isTabDepthKeepalivePath(curPath)) {
      captureTabDepthKeepalive(curPath, childrenRef.current, ownProfileHref)
    }
    if (leaving && leaving !== id) {
      flushScrollLive()
      persistActivePrimaryScroll()
      if (leaving === 'feed') persistFeedReturnBeforeLeave()
    }
    if (id === 'feed' && leaving !== 'feed' && !readFeedStackPinned()) {
      clearFeedReturnPending()
    }
  if (id === 'discover' && normalizeTabPath(href) === '/discover') {
    const kept = peekNewestDepthForTab('discover')
    if (kept) {
      setTabDepthOverlay(kept)
      pushHref = kept.path
    } else {
      setTabDepthOverlay((o) => (o?.primaryTab === 'discover' ? null : o))
    }
  }
    if (id === 'you') {
      pushHref = '/you'
    }
    if (id === 'you' && pushHref === '/you') {
      const kept = peekNewestDepthForTab('you')
      if (kept && isOwnProfileDepthPath(kept.path, ownProfileHref)) {
        setTabDepthOverlay(kept)
        pushHref = kept.path
      } else {
        setTabDepthOverlay((o) => (o?.primaryTab === 'you' ? null : o))
      }
    }
    intentHrefRef.current = pushHref ? normalizeTabPath(pushHref) : null
    paintedTabRef.current = id
    const paint = () => {
      setPaintedTab(id)
      setNavPending(true)
    }
    try {
      flushSync(paint)
    } catch {
      paint()
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(MARGO_NAV_START))
    }
    if (pushHref) {
      const leavingSignin = normalizeTabPath(pathname) === '/signin'
      const tabDest = normalizeTabPath(href)
      const routeDest = pushHref ? normalizeTabPath(pushHref) : ''
      if (leavingSignin) router.replace(pushHref, { scroll: false })
      else if (routeDest && routeDest !== tabDest) router.replace(pushHref, { scroll: false })
      else router.push(pushHref, { scroll: false })
    }
    return true
  }, [ownProfileHref, routeTab, pathname, router, endPeek, acknowledgePrimaryTab])

  useEffect(() => {
    const p = normalizeTabPath(pathname)
    if (p === '/discover') {
      clearDiscoverDepth()
      clearTabDepthKeepalive('/discover/songs')
      setTabDepthOverlay((o) => (o?.primaryTab === 'discover' ? null : o))
    }
  }, [pathname])

  useEffect(() => {
    if (!ownProfileHref && cacheRef.current.has('you')) {
      cacheRef.current.delete('you')
      paneElsRef.current.delete('you')
      delete frozenScrollRef.current.you
      const map = readStoredScrollMap()
      delete map.you
      writeStoredScrollMap(map)
      if (peekMetaRef.current?.id === 'you') endPeek()
      setCacheVersion(v => v + 1)
    }
  }, [ownProfileHref, endPeek])

  useEffect(() => {
    if (typeof history === 'undefined') return
    if (!activeTab) return
    const prev = history.scrollRestoration
    history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    return () => {
      history.scrollRestoration = prev
    }
  }, [activeTab])

  useLayoutEffect(() => {
    const prev = prevTabRef.current
    const frozen = frozenScrollRef.current

    if (peekMetaRef.current) {
      peekMetaRef.current = null
      stripOffsetRef.current = 0
      setPeekTabState(null)
    }

    if (prev && prev !== activeTab) {
      const el = paneElsRef.current.get(prev)
      const prior = frozen[prev]
      const surface = el && prev === 'feed' ? feedSectorScrollEl(el) : el
      const live = surface?.scrollTop ?? el?.scrollTop ?? 0
      const y = prior != null ? (live === 0 ? prior : live) : live
      persistScroll(
        frozen,
        prev,
        y,
        prev === 'feed' && el && live > 0 ? feedAnchorFromPane(el) : undefined,
      )
      if (prev === 'feed' && el) {
        const sector = feedSectorScrollEl(el)
        if (Math.abs(sector.scrollTop - y) > 1) sector.scrollTop = y
      } else if (el && Math.abs(el.scrollTop - y) > 1) {
        el.scrollTop = y
      }
    }

    if (activeTab) {
      const el = paneElsRef.current.get(activeTab)
      if (el) {
        if (activeTab === 'feed') {
          const surface = feedSectorScrollEl(el)
          const target = frozen[activeTab] ?? readStoredScrollMap()[activeTab] ?? surface.scrollTop
          restoreExactElementScroll(surface, target)
          restoreActivePrimaryScroll()
          syncFeedTopChromeFromScroll(feedContentTabFromDocument())
          frozen[activeTab] = surface.scrollTop
          requestAnimationFrame(() => {
            restoreExactElementScroll(surface, target)
            restoreActivePrimaryScroll()
            syncFeedTopChromeFromScroll(feedContentTabFromDocument())
          })
        } else {
          const target =
            frozen[activeTab] ?? readStoredScrollMap()[activeTab] ?? el.scrollTop
          if (target != null && Math.abs(el.scrollTop - target) > 1) {
            restoreExactElementScroll(el, target)
          }
          frozen[activeTab] = target
          requestAnimationFrame(() => {
            if (Math.abs(el.scrollTop - target) > 1) {
              restoreExactElementScroll(el, target)
            }
          })
        }
      }
      window.scrollTo(0, 0) // reset document scroll; primary panes are position:fixed
    }

    for (const el of paneElsRef.current.values()) {
      if (!el) continue
      el.style.transform = ''
      el.style.willChange = ''
    }

    prevTabRef.current = activeTab
  }, [activeTab, pathname])

  useEffect(() => {
    if (!activeTab || !onPrimarySurface) return
    const el = paneElsRef.current.get(activeTab)
    if (!el) return
    let raf = 0
    const onScroll = (ev: Event) => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        const target = ev.target
        const surface =
          target instanceof HTMLElement && el.contains(target)
            ? target
            : activeTab === 'feed'
              ? feedSectorScrollEl(el)
              : el
        const y = surface.scrollTop
        frozenScrollRef.current[activeTab] = y
        writeScrollLive(`primary:${activeTab}`, { y })
        persistScroll(
          frozenScrollRef.current,
          activeTab,
          y,
          activeTab === 'feed' && y > 0 ? feedAnchorFromPane(el) : undefined,
        )
      })
    }
    const surfaces = paneScrollSurfaces(activeTab, el)
    for (const surface of surfaces) {
      surface.addEventListener('scroll', onScroll, { passive: true })
    }
    return () => {
      for (const surface of surfaces) {
        surface.removeEventListener('scroll', onScroll)
      }
    }
  }, [activeTab, onPrimarySurface])

  useLayoutEffect(() => {
    if (!peekTab) return
    const el = paneElsRef.current.get(peekTab)
    if (!el) return
    const y = frozenScrollRef.current[peekTab] ?? readStoredScrollMap()[peekTab] ?? 0
    if (Math.abs(el.scrollTop - y) > 1) el.scrollTop = y
    applyStripTransforms()
  }, [peekTab, applyStripTransforms])

  useEffect(() => {
    if (!activeTab) return
    const el = paneElsRef.current.get(activeTab)
    if (!el) return
    const tabId = activeTab

    const onScroll = (ev: Event) => {
      if (el.getAttribute('data-margo-primary-tab-active') !== '1') return
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || Number(cs.opacity) === 0) return
      if (el.scrollLeft !== 0) el.scrollLeft = 0
      const target = ev.target
      const scrollSurface =
        target instanceof HTMLElement && el.contains(target)
          ? target
          : tabId === 'feed'
            ? feedSectorScrollEl(el)
            : el
      persistScroll(
        frozenScrollRef.current,
        tabId,
        scrollSurface.scrollTop,
        tabId === 'feed' ? feedAnchorFromPane(el) : undefined,
      )
    }
    const surfaces = paneScrollSurfaces(tabId, el)
    for (const surface of surfaces) {
      surface.addEventListener('scroll', onScroll, { passive: true })
    }
    if (el.getAttribute('data-margo-primary-tab-active') === '1') {
      const scrollSurface = tabId === 'feed' ? feedSectorScrollEl(el) : el
      persistScroll(
        frozenScrollRef.current,
        tabId,
        scrollSurface.scrollTop,
        tabId === 'feed' ? feedAnchorFromPane(el) : undefined,
      )
    }
    return () => {
      for (const surface of surfaces) {
        surface.removeEventListener('scroll', onScroll)
      }
    }
  }, [activeTab, pathname])

  useEffect(() => {
    const persistVisible = () => {
      for (const [id, pane] of paneElsRef.current) {
        if (!pane) continue
        const cs = getComputedStyle(pane)
        if (cs.display === 'none' || Number(cs.opacity) === 0) continue
        const surface = id === 'feed' ? feedSectorScrollEl(pane) : pane
        const y = surface.scrollTop
        persistScroll(
          frozenScrollRef.current,
          id,
          y,
          id === 'feed' && y > 0 ? feedAnchorFromPane(pane) : undefined,
        )
      }
    }
    const restoreFromBfCache = () => {
      const tab = activeTabRef.current
      if (!tab) return
      const el = paneElsRef.current.get(tab)
      if (!el) return
      if (tab === 'feed') {
        const surface = feedSectorScrollEl(el)
        const target = frozenScrollRef.current[tab] ?? readStoredScrollMap()[tab] ?? surface.scrollTop
        restoreExactElementScroll(surface, target)
        restoreActivePrimaryScroll()
        syncFeedTopChromeFromScroll(feedContentTabFromDocument())
        requestAnimationFrame(() => {
          restoreExactElementScroll(surface, target)
          restoreActivePrimaryScroll()
          syncFeedTopChromeFromScroll(feedContentTabFromDocument())
        })
      } else {
        const target = frozenScrollRef.current[tab] ?? readStoredScrollMap()[tab] ?? el.scrollTop
        restoreExactElementScroll(el, target)
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persistVisible()
    }
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) restoreFromBfCache()
    }
    window.addEventListener('pagehide', persistVisible)
    window.addEventListener('pageshow', onPageShow)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', persistVisible)
      window.removeEventListener('pageshow', onPageShow)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const ctx = useMemo<PrimaryTabContextValue>(
    () => ({
      activeTab,
      deepNavPaintPath,
      barTab,
      selectionTab,
      paintedTab,
      ackedTab,
      routeTab,
      peekTab,
      pendingTab: navPending ? paintedTab : null,
      isOnPrimaryTab: activeTab !== null,
      isTabActive: (id: PrimaryTabId) => activeTab === id,
      isTabAcked: (id: PrimaryTabId) => ackedTab === id,
      isTabPending: (id: PrimaryTabId) => ringTab === id,
      hasCachedTab,
      acknowledgePrimaryTab,
      navigatePrimaryTab,
      beginPeek,
      setStripOffset,
      endPeek,
    }),
    [activeTab, deepNavPaintPath, barTab, selectionTab, paintedTab, ackedTab, routeTab, peekTab, navPending, ringTab, hasCachedTab, acknowledgePrimaryTab, navigatePrimaryTab, beginPeek, setStripOffset, endPeek]
  )

  usePrimaryTabSwipeGesture(enableSwipeGesture, ownProfileHref, {
    beginPeek,
    setStripOffset,
    endPeek,
    hasCachedTab,
    prepareTab: (id) => {
      closeHubOverlay()
      endPeek()
      const curPath = normalizeTabPath(pathname)
      if (isTabDepthKeepalivePath(curPath)) {
        captureTabDepthKeepalive(curPath, childrenRef.current, ownProfileHref)
      }
      const leaving = activeTabRef.current
      if (leaving && leaving !== id) {
        flushScrollLive()
        persistActivePrimaryScroll()
        if (leaving === 'feed') persistFeedReturnBeforeLeave()
      }
      intentGenRef.current += 1
      intentHrefRef.current =
        id === 'you' ? '/you' : '/' + id
      paintedTabRef.current = id
      const paint = () => {
        setPaintedTab(id)
        setNavPending(true)
      }
      try {
        flushSync(paint)
      } catch {
        paint()
      }
    },
  })

  const cached = [...cacheRef.current.entries()]
  const showSkeleton = !!activeTab && !cacheRef.current.has(activeTab)
  const showDeepNavSkeleton = deepNavInFlight && !!deepNavHref
  const onSigninRoute = normalizeTabPath(pathname) === '/signin'
  const showAppChildren =
    !showDeepNavSkeleton
    && (activeTab === null || feedStackOverlay)
    && !(onSigninRoute && barTab !== null && barTab !== 'you' && !feedStackOverlay)

  return (
    <PrimaryTabContext.Provider value={ctx}>
      <div className="margo-primary-chrome" data-margo-primary-chrome>
        {chrome}
      </div>
      {cached.map(([id, node]) => {
        const isCommittedActive = activeTab === id
        const isPeek = peekTab === id && !navPending
        const painted = isCommittedActive || isPeek
        const show = painted && onPrimarySurface
        const feedUnderStack = feedStackOverlay && id === 'feed'
        const committed = isCommittedActive && !feedUnderStack
        return (
          <Activity key={id} mode={painted ? 'visible' : 'hidden'}>
            <div
              ref={(nodeEl) => {
                paneElsRef.current.set(id, nodeEl)
              }}
              data-margo-primary-tab={id}
              data-margo-primary-tab-active={isCommittedActive ? '1' : '0'}
              data-margo-primary-tab-peek={isPeek ? '1' : '0'}
              data-margo-primary-tab-shown={show ? '1' : '0'}
              data-margo-feed-stack-underlay={feedUnderStack ? '1' : '0'}
              hidden={!show}
              aria-hidden={feedUnderStack || !isCommittedActive}
              style={{
                ...paneStyle(painted, committed, show),
                pointerEvents: feedUnderStack ? 'none' : committed ? 'auto' : 'none',
                zIndex: feedUnderStack ? 2 : committed ? 2 : painted ? 1 : 0,
              }}
            >
              {tabDepthOverlay?.primaryTab === id ? tabDepthOverlay.node : node}
            </div>
          </Activity>
        )
      })}

      {showSkeleton && activeTab && (
        <div
          data-margo-primary-tab-skeleton={activeTab}
          style={paneStyle(true, true, true)}
        >
          <PrimaryTabPaneSkeleton tab={activeTab} />
        </div>
      )}

      {showDeepNavSkeleton && deepNavHref ? (
        <div
          data-margo-hub-deep-nav-paint={normalizeTabPath(deepNavHref)}
          style={paneStyle(true, true, true)}
        >
          <HubDeepNavSkeleton href={deepNavHref} />
        </div>
      ) : null}

      {showAppChildren ? (
        feedStackOverlay ? (
          <div
            className="margo-feed-stack-overlay"
            data-margo-feed-stack-overlay={normalizeTabPath(pathname)}
            style={{
              ...paneStyle(true, true, true),
              zIndex: 4,
            }}
          >
            {children}
          </div>
        ) : (
          children
        )
      ) : null}
    </PrimaryTabContext.Provider>
  )
}
