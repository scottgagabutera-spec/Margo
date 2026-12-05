/** Trusted R2 host for catalog audio + artwork. */
export const MARGO_AUDIO_HOST = 'audio.trymargo.com'

const ALLOWED_PATH_PREFIXES = [
  '/Margo/audio/',
  '/Margo/artwork/',
  '/Margo/artists/',
] as const

export function isAllowedExportMediaUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    if (host.includes('r2.cloudflarestorage.com')) return false
    if (host === MARGO_AUDIO_HOST || host.endsWith('.trymargo.com')) {
      return ALLOWED_PATH_PREFIXES.some((prefix) => parsed.pathname.startsWith(prefix))
    }
    return false
  } catch {
    return false
  }
}

/** Preview / local hosts cannot fetch R2 audio directly (CORS). Use same-origin proxy. */
export function shouldProxyExportMedia(): boolean {
  if (typeof window === 'undefined') return false
  const { hostname } = window.location
  if (hostname === 'trymargo.com' || hostname.endsWith('.trymargo.com')) return false
  return true
}

export function resolveExportMediaFetchUrl(mediaUrl: string): string {
  if (!mediaUrl?.trim()) return mediaUrl
  if (!isAllowedExportMediaUrl(mediaUrl)) return mediaUrl
  if (typeof window === 'undefined') return mediaUrl
  const params = new URLSearchParams({ url: mediaUrl })
  return `/api/moment-export/media?${params.toString()}`
}

/** Browser video encode + preview diagnostics (no secrets). */
export function logPromoteAudioFetch(meta: {
  phase: 'export-decode' | 'preview-play'
  sourceUrl: string
  fetchUrl: string
  status?: number
  detail?: string
}): void {
  if (typeof console === 'undefined') return
  console.info('[margo/promote-audio]', meta)
}
