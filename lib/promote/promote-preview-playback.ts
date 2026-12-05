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

/** Unmute and restore volume before preview from a user tap (promote queue, export). */
export function ensureEngineAudibleForUserPreview(): void {
  const state = getAudioEngineState()
  if (state.muted) toggleMute()
  if (state.volume <= 0) setVolume(1)
}

/** Synchronous snippet toggle/start — must run inside the play button click handler. */
export function playPromotePreviewSnippet(request: PlaySnippetRequest): void {
  ensureEngineAudibleForUserPreview()
  const fetchUrl =
    typeof window !== 'undefined'
      ? resolveExportMediaFetchUrl(request.audioUrl)
      : request.audioUrl
  logPromoteAudioFetch({
    phase: 'preview-play',
    sourceUrl: request.audioUrl,
    fetchUrl,
    detail: `songId=${request.songId} ${request.startSec}-${request.endSec}s`,
  })
  playOrToggleSnippet({ ...request, audioUrl: fetchUrl })
}