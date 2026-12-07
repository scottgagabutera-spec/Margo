/** Scroll anchoring + top animation for the feed "new posts" pill (lyrics sector scroller). */

export type FeedScrollAnchorCapture = {
  postId: string
  viewportOffsetPx: number
}

export function captureFeedLyricsScrollAnchor(scroller: HTMLElement): FeedScrollAnchorCapture | null {
  const sectorTop = scroller.getBoundingClientRect().top
  const nodes = scroller.querySelectorAll<HTMLElement>('[id^="feed-post-"]')
  for (const node of nodes) {
    const r = node.getBoundingClientRect()
    if (r.bottom <= sectorTop + 8) continue
    const postId = node.id.startsWith('feed-post-') ? node.id.slice('feed-post-'.length) : node.id
    return { postId, viewportOffsetPx: r.top - sectorTop }
  }
  return null
}

export function applyFeedLyricsScrollAnchor(
  scroller: HTMLElement,
  anchor: FeedScrollAnchorCapture,
): boolean {
  const el = document.getElementById(`feed-post-${anchor.postId}`)
  if (!(el instanceof HTMLElement)) return false
  const sectorTop = scroller.getBoundingClientRect().top
  const currentOffset = el.getBoundingClientRect().top - sectorTop
  const delta = currentOffset - anchor.viewportOffsetPx
  if (Math.abs(delta) > 1) scroller.scrollTop += delta
  return true
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t)
}

export function animateFeedLyricsScrollToTop(
  scroller: HTMLElement,
  durationMs: number,
  reducedMotion: boolean,
): void {
  if (reducedMotion || durationMs <= 0) {
    scroller.scrollTop = 0
    return
  }
  const startY = scroller.scrollTop
  if (startY <= 0) return
  const t0 = performance.now()
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / durationMs)
    scroller.scrollTop = startY + (0 - startY) * easeOutQuad(p)
    if (p < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}