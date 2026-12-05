import {
  getAudioEngineState,
  playOrToggleSnippet,
  setVolume,
  toggleMute,
  type PlaySnippetRequest,
} from '@/lib/audio-engine'

/** Unmute and restore volume before preview from a user tap (promote queue, export). */
export function ensureEngineAudibleForUserPreview(): void {
  const state = getAudioEngineState()
  if (state.muted) toggleMute()
  if (state.volume <= 0) setVolume(1)
}

/** Synchronous snippet toggle/start — must run inside the play button click handler. */
export function playPromotePreviewSnippet(request: PlaySnippetRequest): void {
  ensureEngineAudibleForUserPreview()
  playOrToggleSnippet(request)
}