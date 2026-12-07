import type { FeedContentTab } from './feed-content-tab.ts'
import { parseFeedContentTab } from './feed-content-tab.ts'

/** Minimal post fields the feed already renders (serializable). */
export type FeedLyricsSnapshotPost = {
  id: string
  text?: string
  emotion?: string
  status?: string
  knowledge?: { song?: string; artist?: string; artwork?: string | null }
  catalogArtworkUrl?: string | null
  username?: string | null
  authorUid?: string | null
  authorAvatarUrl?: string | null
  authorDisplayName?: string | null
  timestamp?: number
  resonates?: number
  replies?: number
  replays?: number
  songId?: string | null
  audioUrl?: string | null
  snippetStart?: number | null
  snippetEnd?: number | null
  isAiGenerated?: boolean
  lines?: unknown[]
  parentPostId?: string | null
}

export const FEED_LYRICS_SNAPSHOT_KEY = 'margo-feed-lyrics-snapshot'
export const FEED_LYRICS_SNAPSHOT_MAX_AGE_MS = 30 * 60 * 1000
export const FEED_LYRICS_SNAPSHOT_MAX_POSTS = 20

export type FeedLyricsScrollAnchor = {
  postId: string
  /** Pixel offset from the top of the anchor post card to the reading position. */
  offsetPx: number
}

export type FeedLyricsSnapshot = {
  version: 1
  at: number
  userId: string | null
  tab: FeedContentTab
  posts: FeedLyricsSnapshotPost[]
  anchor: FeedLyricsScrollAnchor | null
  vibeKey?: string
}

export type FeedLyricsSnapshotInput = Omit<FeedLyricsSnapshot, 'version' | 'at'>

function vibeKeyFromSearch(): string {
  if (typeof window === 'undefined') return ''
  const vibe = new URLSearchParams(window.location.search).get('vibe')?.trim()
  return vibe ? vibe.toLowerCase() : ''
}

export function isFeedLyricsSnapshotValid(
  snap: FeedLyricsSnapshot | null,
  input: { userId: string | null; now?: number; vibeKey?: string },
): boolean {
  if (!snap || snap.version !== 1) return false
  const now = input.now ?? Date.now()
  if (now - snap.at > FEED_LYRICS_SNAPSHOT_MAX_AGE_MS) return false
  if (snap.userId !== input.userId) return false
  if ((input.vibeKey ?? vibeKeyFromSearch()) !== (snap.vibeKey ?? '')) return false
  return snap.posts.length > 0
}

export function trimPostsForSnapshot<T extends FeedLyricsSnapshotPost>(posts: T[]): T[] {
  return posts.slice(0, FEED_LYRICS_SNAPSHOT_MAX_POSTS)
}

export function buildFeedLyricsSnapshotPayload(input: FeedLyricsSnapshotInput): FeedLyricsSnapshot {
  return {
    version: 1,
    at: Date.now(),
    userId: input.userId,
    tab: input.tab,
    posts: trimPostsForSnapshot(input.posts),
    anchor: input.anchor,
    vibeKey: input.vibeKey ?? vibeKeyFromSearch(),
  }
}

export function loadFeedLyricsSnapshot(): FeedLyricsSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(FEED_LYRICS_SNAPSHOT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as FeedLyricsSnapshot
    if (parsed?.version !== 1 || !Array.isArray(parsed.posts)) return null
    return parsed
  } catch {
    return null
  }
}

export function saveFeedLyricsSnapshot(input: FeedLyricsSnapshotInput): void {
  if (typeof window === 'undefined') return
  try {
    const payload = buildFeedLyricsSnapshotPayload(input)
    localStorage.setItem(FEED_LYRICS_SNAPSHOT_KEY, JSON.stringify(payload))
  } catch {
    /* quota / private */
  }
}

export function clearFeedLyricsSnapshot(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(FEED_LYRICS_SNAPSHOT_KEY)
  } catch {
    /* */
  }
}

/** Merge server refresh into visible list — never drop visible ids; append unknown at end. */
export function mergeFeedPostsPreservingViewport<T extends FeedLyricsSnapshotPost>(prev: T[], incoming: T[]): T[] {
  if (incoming.length === 0) return prev.length > 0 ? prev : incoming
  if (prev.length === 0) return incoming
  const incomingById = new Map(incoming.map((p) => [p.id, p]))
  const seen = new Set<string>()
  const out: T[] = []
  for (const p of prev) {
    const fresh = incomingById.get(p.id)
    if (fresh) {
      out.push(fresh)
      seen.add(p.id)
    } else {
      out.push(p)
    }
  }
  for (const p of incoming) {
    if (!seen.has(p.id)) out.push(p)
  }
  return out
}

export function captureFeedLyricsAnchorFromDom(tab: FeedContentTab): FeedLyricsScrollAnchor | null {
  if (typeof document === 'undefined' || tab !== 'lyrics') return null
  const sector = document.querySelector<HTMLElement>('[data-margo-feed-subtab-pane-active="1"][data-margo-feed-subtab="lyrics"]')
    ?? document.querySelector<HTMLElement>('[data-margo-feed-subtab="lyrics"]')
  if (!sector) return null
  const sectorTop = sector.getBoundingClientRect().top
  const nodes = sector.querySelectorAll<HTMLElement>('[id^="feed-post-"]')
  let anchorEl: HTMLElement | null = null
  for (const node of nodes) {
    const r = node.getBoundingClientRect()
    if (r.bottom > sectorTop + 72) {
      anchorEl = node
      break
    }
  }
  if (!anchorEl) return null
  const postId = anchorEl.id.slice('feed-post-'.length)
  const readingY = sector.scrollTop + (anchorEl.getBoundingClientRect().top - sectorTop)
  const offsetInCard = Math.max(0, Math.round(readingY - anchorEl.offsetTop))
  return { postId, offsetPx: offsetInCard }
}

export function scrollToFeedLyricsAnchor(anchor: FeedLyricsScrollAnchor): boolean {
  if (typeof document === 'undefined') return false
  const sector = document.querySelector<HTMLElement>('[data-margo-feed-subtab="lyrics"]')
  if (!sector) return false
  const el = document.getElementById(`feed-post-${anchor.postId}`)
  if (!(el instanceof HTMLElement)) return false
  const y = Math.max(0, el.offsetTop + anchor.offsetPx)
  sector.scrollTop = y
  return true
}

export function readSnapshotTab(snap: FeedLyricsSnapshot | null): FeedContentTab {
  if (!snap?.tab) return 'lyrics'
  return parseFeedContentTab(snap.tab)
}