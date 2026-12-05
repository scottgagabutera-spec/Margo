import {
  getAudioEngineState,
  playOrToggleSnippet,
  setVolume,
  toggleMute,
  type PlaySnippetRequest,
} from '@/lib/audio-engine'
import {
  logPromoteAudioFetch,
  resolveExportMediaFetchUrl,
} from '@/lib/moment-export/video/resolve-export-media-url'
import {
  resolveCatalogPlaybackMediaUrl,
  type CatalogPlaybackResolveContext,
} from '@/lib/r2/resolve-catalog-playback-url'

/** Unmute and restore volume before preview from a user tap (promote queue, export). */
export function ensureEngineAudibleForUserPreview(): void {
  const state = getAudioEngineState()
  if (state.muted) toggleMute()
  if (state.volume <= 0) setVolume(1)
}

/** Synchronous snippet toggle/start — must run inside the play button click handler. */
export function playPromotePreviewSnippet(
  request: PlaySnippetRequest,
  resolveCtx?: CatalogPlaybackResolveContext,
): void {
  ensureEngineAudibleForUserPreview()
  const canonical =
    resolveCatalogPlaybackMediaUrl(request.audioUrl, resolveCtx) ?? request.audioUrl
  const playbackUrl =
    typeof window !== 'undefined'
      ? resolveExportMediaFetchUrl(canonical)
      : canonical
  logPromoteAudioFetch({
    phase: 'preview-play',
    sourceUrl: request.audioUrl,
    fetchUrl: playbackUrl,
    detail: `songId=${request.songId} ${request.startSec}-${request.endSec}s`,
  })
  playOrToggleSnippet({ ...request, audioUrl: playbackUrl })
}