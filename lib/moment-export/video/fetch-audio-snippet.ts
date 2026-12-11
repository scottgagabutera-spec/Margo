/** start/end are seconds relative to decode t=0, not full-song timeline. */
export function trimAudioBuffer(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number,
): AudioBuffer {
  const sampleRate = buffer.sampleRate
  const startSample = Math.max(0, Math.floor(startSec * sampleRate))
  const endSample = Math.min(buffer.length, Math.ceil(endSec * sampleRate))
  const length = Math.max(0, endSample - startSample)
  if (length === 0) {
    throw new Error('This moment has no audio. Choose another moment.')
  }
  const out = new AudioBuffer({
    numberOfChannels: buffer.numberOfChannels,
    length,
    sampleRate,
  })
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    out.copyToChannel(buffer.getChannelData(ch).subarray(startSample, endSample), ch)
  }
  return out
}

const RANGE_BYTES_PER_SEC = 20_000
const AUDIO_FETCH_PAD_SEC = 1.5

/** Trimmed export window vs requested song seconds. */
export const SNIPPET_DURATION_TOLERANCE_SEC = 0.06

/**
 * Cap for full-file audio fetch on phones — avoids decoding very large MP3s in-browser.
 * Typical catalog singles are well under this; fallback still requires verify pass.
 */
export const EXPORT_FULL_AUDIO_MAX_BYTES = 32 * 1024 * 1024

export function snippetTimesRelativeToDecode(
  snippetStartSec: number,
  snippetEndSec: number,
  decodeStartSec: number,
): { trimStartSec: number; trimEndSec: number } {
  return {
    trimStartSec: Math.max(0, snippetStartSec - decodeStartSec),
    trimEndSec: Math.max(0, snippetEndSec - decodeStartSec),
  }
}

export function expectedSnippetDurationSec(snippetStartSec: number, snippetEndSec: number): number {
  return snippetEndSec - snippetStartSec
}

export function parseContentRangeByteStart(contentRange: string | null): number | null {
  if (!contentRange) return null
  const match = /^bytes\s+(\d+)-\d+\/(?:\d+|\*)/i.exec(contentRange.trim())
  return match ? Number(match[1]) : null
}

export function rangeResponseByteStartAligned(
  contentRange: string | null,
  expectedRangeStart: number,
): boolean {
  const byteStart = parseContentRangeByteStart(contentRange)
  if (byteStart == null) return false
  const slack = Math.max(4096, Math.floor(expectedRangeStart * 0.03))
  return byteStart >= Math.max(0, expectedRangeStart - slack)
    && byteStart <= expectedRangeStart + slack
}

export function snippetWindowFitsDecodedBuffer(
  decodedDurationSec: number,
  decodeStartSec: number,
  snippetStartSec: number,
  snippetEndSec: number,
): boolean {
  const expectedDur = expectedSnippetDurationSec(snippetStartSec, snippetEndSec)
  if (expectedDur <= 0) return false
  const { trimStartSec, trimEndSec } = snippetTimesRelativeToDecode(
    snippetStartSec,
    snippetEndSec,
    decodeStartSec,
  )
  if (trimEndSec <= trimStartSec) return false
  if (trimEndSec > decodedDurationSec + SNIPPET_DURATION_TOLERANCE_SEC) return false
  const actualDur = trimEndSec - trimStartSec
  return Math.abs(actualDur - expectedDur) <= SNIPPET_DURATION_TOLERANCE_SEC
}

export function trimSnippetFromSongTimeline(
  buffer: AudioBuffer,
  snippetStartSec: number,
  snippetEndSec: number,
): AudioBuffer {
  return trimAudioBuffer(buffer, snippetStartSec, snippetEndSec)
}

export function assertVerifiedSnippetBuffer(
  buffer: AudioBuffer,
  snippetStartSec: number,
  snippetEndSec: number,
): void {
  const expectedDur = expectedSnippetDurationSec(snippetStartSec, snippetEndSec)
  if (expectedDur <= 0) {
    throw new Error('This moment has no audio. Choose another moment.')
  }
  if (Math.abs(buffer.duration - expectedDur) > SNIPPET_DURATION_TOLERANCE_SEC) {
    throw new Error(
      'Video export could not verify the audio clip for this moment. Try again on Wi‑Fi or pick a shorter moment.',
    )
  }
}

type FetchLike = typeof fetch

export type FetchAndDecodeAudioSnippetOptions = {
  fetch?: FetchLike
  decodeAudioData?: (raw: ArrayBuffer) => Promise<AudioBuffer>
}

function assertFullAudioByteSize(byteLength: number): void {
  if (byteLength > EXPORT_FULL_AUDIO_MAX_BYTES) {
    throw new Error(
      `This song file is too large to verify for export on this device (max ${Math.round(
        EXPORT_FULL_AUDIO_MAX_BYTES / (1024 * 1024),
      )} MB). Try again on desktop or Wi‑Fi.`,
    )
  }
}

async function fetchRangeAudioBytes(
  fetchImpl: FetchLike,
  fetchUrl: string,
  startSec: number,
  endSec: number,
  signal?: AbortSignal,
  sourceUrl?: string,
): Promise<{ buffer: ArrayBuffer; contentRange: string | null; expectedRangeStart: number }> {
  const decodeStartSec = Math.max(0, startSec - AUDIO_FETCH_PAD_SEC)
  const expectedRangeStart = Math.max(0, Math.floor(decodeStartSec * RANGE_BYTES_PER_SEC))
  const rangeEnd = Math.ceil((endSec + AUDIO_FETCH_PAD_SEC) * RANGE_BYTES_PER_SEC)
  const rangeHeader = `bytes=${expectedRangeStart}-${rangeEnd}`
  const { logPromoteAudioFetch } = await import('@/lib/moment-export/video/resolve-export-media-url')

  let res = await fetchImpl(fetchUrl, { signal, headers: { Range: rangeHeader } })
  logPromoteAudioFetch({
    phase: 'export-decode',
    sourceUrl: sourceUrl || fetchUrl,
    fetchUrl,
    status: res.status,
    detail: 'range',
  })
  if (res.status === 416 || res.status === 502 || (!res.ok && res.status !== 206)) {
    const widerEnd = Math.ceil((endSec + 4) * RANGE_BYTES_PER_SEC)
    res = await fetchImpl(fetchUrl, { signal, headers: { Range: `bytes=0-${widerEnd}` } })
    logPromoteAudioFetch({
      phase: 'export-decode',
      sourceUrl: sourceUrl || fetchUrl,
      fetchUrl,
      status: res.status,
      detail: 'range-wider',
    })
  }
  if (!res.ok && res.status !== 206) {
    throw new Error(`Could not load audio for video export (${res.status})`)
  }
  return {
    buffer: await res.arrayBuffer(),
    contentRange: res.headers.get('Content-Range'),
    expectedRangeStart: res.status === 206
      ? expectedRangeStart
      : 0,
  }
}

async function fetchFullAudioBytes(
  fetchImpl: FetchLike,
  fetchUrl: string,
  signal?: AbortSignal,
  sourceUrl?: string,
): Promise<ArrayBuffer> {
  const { logPromoteAudioFetch } = await import('@/lib/moment-export/video/resolve-export-media-url')
  const res = await fetchImpl(fetchUrl, { signal })
  logPromoteAudioFetch({
    phase: 'export-decode',
    sourceUrl: sourceUrl || fetchUrl,
    fetchUrl,
    status: res.status,
    detail: 'full-verify',
  })
  if (!res.ok) {
    throw new Error(`Could not load audio for video export (${res.status})`)
  }
  const buffer = await res.arrayBuffer()
  assertFullAudioByteSize(buffer.byteLength)
  return buffer
}

async function decodeTrimFromOffset(
  decodeAudioData: (raw: ArrayBuffer) => Promise<AudioBuffer>,
  raw: ArrayBuffer,
  decodeStartSec: number,
  snippetStartSec: number,
  snippetEndSec: number,
): Promise<AudioBuffer> {
  const decoded = await decodeAudioData(raw.slice(0))
  if (decoded.length === 0 || decoded.duration <= 0) {
    throw new Error('This moment has no audio. Choose another moment.')
  }
  if (!snippetWindowFitsDecodedBuffer(
    decoded.duration,
    decodeStartSec,
    snippetStartSec,
    snippetEndSec,
  )) {
    throw new Error('range-window-mismatch')
  }
  const { trimStartSec, trimEndSec } = snippetTimesRelativeToDecode(
    snippetStartSec,
    snippetEndSec,
    decodeStartSec,
  )
  return trimAudioBuffer(decoded, trimStartSec, trimEndSec)
}

async function decodeTrimFromSongStart(
  decodeAudioData: (raw: ArrayBuffer) => Promise<AudioBuffer>,
  raw: ArrayBuffer,
  snippetStartSec: number,
  snippetEndSec: number,
): Promise<AudioBuffer> {
  const decoded = await decodeAudioData(raw.slice(0))
  if (decoded.length === 0 || decoded.duration <= 0) {
    throw new Error('This moment has no audio. Choose another moment.')
  }
  if (snippetEndSec > decoded.duration + SNIPPET_DURATION_TOLERANCE_SEC) {
    throw new Error(
      'Video export could not verify the audio clip for this moment. Try again on Wi‑Fi or pick a shorter moment.',
    )
  }
  const trimmed = trimSnippetFromSongTimeline(decoded, snippetStartSec, snippetEndSec)
  assertVerifiedSnippetBuffer(trimmed, snippetStartSec, snippetEndSec)
  return trimmed
}

export async function fetchAndDecodeAudioSnippet(
  audioUrl: string,
  startSec: number,
  endSec: number,
  signal?: AbortSignal,
  resolveCtx?: import('@/lib/r2/resolve-catalog-playback-url').CatalogPlaybackResolveContext,
  options?: FetchAndDecodeAudioSnippetOptions,
): Promise<AudioBuffer> {
  const { resolveCatalogPlaybackMediaUrl } = await import('@/lib/r2/resolve-catalog-playback-url')
  const { resolveExportMediaFetchUrl } = await import('@/lib/moment-export/video/resolve-export-media-url')
  const canonical = resolveCatalogPlaybackMediaUrl(audioUrl, resolveCtx) ?? audioUrl
  const fetchUrl = resolveExportMediaFetchUrl(canonical)
  const decodeStartSec = Math.max(0, startSec - AUDIO_FETCH_PAD_SEC)
  const fetchImpl = options?.fetch ?? fetch

  const decodeState = { ctx: null as AudioContext | null }
  const decodeAudioData = options?.decodeAudioData ?? (async (raw: ArrayBuffer) => {
    if (decodeState.ctx == null) {
      if (typeof AudioContext === 'undefined') {
        throw new Error('Audio decode is not available in this environment')
      }
      decodeState.ctx = new AudioContext()
    }
    return decodeState.ctx.decodeAudioData(raw.slice(0))
  })

  try {
  let rangeTrim: AudioBuffer | null = null
  try {
    const ranged = await fetchRangeAudioBytes(
      fetchImpl,
      fetchUrl,
      startSec,
      endSec,
      signal,
      audioUrl,
    )
    const aligned = rangeResponseByteStartAligned(
      ranged.contentRange,
      ranged.expectedRangeStart,
    )
    if (aligned) {
      try {
        rangeTrim = await decodeTrimFromOffset(
          decodeAudioData,
          ranged.buffer,
          decodeStartSec,
          startSec,
          endSec,
        )
      } catch (err) {
        if ((err as Error)?.message !== 'range-window-mismatch') throw err
        rangeTrim = null
      }
    }
  } catch {
    rangeTrim = null
  }

  let fullTrim: AudioBuffer
  try {
    const fullRaw = await fetchFullAudioBytes(fetchImpl, fetchUrl, signal, audioUrl)
    fullTrim = await decodeTrimFromSongStart(decodeAudioData, fullRaw, startSec, endSec)
  } catch (err) {
    const msg = (err as Error)?.message || 'Network error'
    if (rangeTrim) {
      assertVerifiedSnippetBuffer(rangeTrim, startSec, endSec)
      return rangeTrim
    }
    throw new Error(`Could not load audio for video export (${msg})`)
  }

  if (rangeTrim) {
    const delta = Math.abs(rangeTrim.duration - fullTrim.duration)
    if (delta > SNIPPET_DURATION_TOLERANCE_SEC) {
      return fullTrim
    }
  }

  return fullTrim
  } finally {
  if (decodeState.ctx !== null) {
    await decodeState.ctx.close()
  }
  }
}

export function truncateAudioBuffer(buffer: AudioBuffer, maxDurationSec: number): AudioBuffer {
  const maxSamples = Math.min(buffer.length, Math.ceil(maxDurationSec * buffer.sampleRate))
  if (maxSamples >= buffer.length) return buffer
  const out = new AudioBuffer({
    numberOfChannels: buffer.numberOfChannels,
    length: maxSamples,
    sampleRate: buffer.sampleRate,
  })
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    out.copyToChannel(buffer.getChannelData(ch).subarray(0, maxSamples), ch)
  }
  return out
}

export function prependSilence(buffer: AudioBuffer, durationSec: number): AudioBuffer {
  const sampleRate = buffer.sampleRate
  const padSamples = Math.max(0, Math.round(durationSec * sampleRate))
  if (padSamples === 0) return buffer
  const out = new AudioBuffer({
    numberOfChannels: buffer.numberOfChannels,
    length: padSamples + buffer.length,
    sampleRate,
  })
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const padded = new Float32Array(out.length)
    padded.set(buffer.getChannelData(ch), padSamples)
    out.copyToChannel(padded, ch)
  }
  return out
}