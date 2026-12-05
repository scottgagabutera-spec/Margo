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

async function fetchAudioArrayBuffer(
  fetchUrl: string,
  startSec: number,
  endSec: number,
  signal?: AbortSignal,
  sourceUrl?: string,
): Promise<ArrayBuffer> {
  const decodeStartSec = Math.max(0, startSec - AUDIO_FETCH_PAD_SEC)
  const rangeStart = Math.max(0, Math.floor(decodeStartSec * RANGE_BYTES_PER_SEC))
  const rangeEnd = Math.ceil((endSec + AUDIO_FETCH_PAD_SEC) * RANGE_BYTES_PER_SEC)
  const rangeHeader = `bytes=${rangeStart}-${rangeEnd}`
  const { logPromoteAudioFetch } = await import('@/lib/moment-export/video/resolve-export-media-url')

  let res = await fetch(fetchUrl, { signal, headers: { Range: rangeHeader } })
  logPromoteAudioFetch({
    phase: 'export-decode',
    sourceUrl: sourceUrl || fetchUrl,
    fetchUrl,
    status: res.status,
    detail: 'range',
  })
  if (res.status === 416 || res.status === 502 || (!res.ok && res.status !== 206)) {
    const widerEnd = Math.ceil((endSec + 4) * RANGE_BYTES_PER_SEC)
    res = await fetch(fetchUrl, { signal, headers: { Range: `bytes=0-${widerEnd}` } })
    logPromoteAudioFetch({
      phase: 'export-decode',
      sourceUrl: sourceUrl || fetchUrl,
      fetchUrl,
      status: res.status,
      detail: 'range-wider',
    })
  }
  if (!res.ok && res.status !== 206) {
    res = await fetch(fetchUrl, { signal })
    logPromoteAudioFetch({
      phase: 'export-decode',
      sourceUrl: sourceUrl || fetchUrl,
      fetchUrl,
      status: res.status,
      detail: 'full-fallback',
    })
  }
  if (!res.ok && res.status !== 206) {
    throw new Error(`Could not load audio for video export (${res.status})`)
  }
  return res.arrayBuffer()
}

export async function fetchAndDecodeAudioSnippet(
  audioUrl: string,
  startSec: number,
  endSec: number,
  signal?: AbortSignal,
  resolveCtx?: import('@/lib/r2/resolve-catalog-playback-url').CatalogPlaybackResolveContext,
): Promise<AudioBuffer> {
  const { resolveCatalogPlaybackMediaUrl } = await import('@/lib/r2/resolve-catalog-playback-url')
  const { resolveExportMediaFetchUrl } = await import('@/lib/moment-export/video/resolve-export-media-url')
  const canonical = resolveCatalogPlaybackMediaUrl(audioUrl, resolveCtx) ?? audioUrl
  const fetchUrl = resolveExportMediaFetchUrl(canonical)
  const decodeStartSec = Math.max(0, startSec - AUDIO_FETCH_PAD_SEC)
  let raw: ArrayBuffer
  try {
    raw = await fetchAudioArrayBuffer(fetchUrl, startSec, endSec, signal, audioUrl)
  } catch (err) {
    const msg = (err as Error)?.message || 'Network error'
    throw new Error(`Could not load audio for video export (${msg})`)
  }
  const ctx = new AudioContext()
  try {
    const decoded = await ctx.decodeAudioData(raw.slice(0))
    if (decoded.length === 0) {
      throw new Error('This moment has no audio. Choose another moment.')
    }
    const { trimStartSec, trimEndSec } = snippetTimesRelativeToDecode(startSec, endSec, decodeStartSec)
    if (trimEndSec <= trimStartSec) {
      throw new Error('This moment has no audio. Choose another moment.')
    }
    return trimAudioBuffer(decoded, trimStartSec, trimEndSec)
  } finally {
    await ctx.close()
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
