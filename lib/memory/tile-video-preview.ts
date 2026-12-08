/** Muted tile video highlights — 4s loop, gated for motion / Data Saver. */

export const MEMORY_TILE_HIGHLIGHT_SEC = 4

export function memoryTileVideoPreviewAllowed(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (conn?.saveData) return false
  return true
}

export function bindMemoryTileHighlightLoop(video: HTMLVideoElement): () => void {
  const onTime = () => {
    if (video.currentTime >= MEMORY_TILE_HIGHLIGHT_SEC) {
      video.currentTime = 0
    }
  }
  video.addEventListener('timeupdate', onTime)
  return () => video.removeEventListener('timeupdate', onTime)
}