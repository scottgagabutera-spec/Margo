import type { MargoMoment } from '@/lib/moment/types'

const NO_AUDIO_MESSAGE = 'This moment has no audio. Choose another moment.'

/** Client-side gate before approve/publish encode. */
export function validatePromoteMomentAudio(moment: MargoMoment): { ok: true } | { ok: false; message: string } {
  const line = moment.lines[0]
  if (!line?.audioUrl?.trim()) {
    return { ok: false, message: NO_AUDIO_MESSAGE }
  }
  const start = line.snippetStart
  const end = line.snippetEnd
  if (typeof start !== 'number' || typeof end !== 'number' || !Number.isFinite(start) || !Number.isFinite(end)) {
    return { ok: false, message: NO_AUDIO_MESSAGE }
  }
  if (end <= start) {
    return { ok: false, message: NO_AUDIO_MESSAGE }
  }
  return { ok: true }
}

export { NO_AUDIO_MESSAGE as PROMOTE_NO_AUDIO_MESSAGE }