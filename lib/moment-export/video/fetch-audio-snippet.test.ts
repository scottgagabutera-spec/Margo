import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EXPORT_FULL_AUDIO_MAX_BYTES,
  fetchAndDecodeAudioSnippet,
  rangeResponseByteStartAligned,
  snippetTimesRelativeToDecode,
  snippetWindowFitsDecodedBuffer,
} from './fetch-audio-snippet.ts'

test('snippetTimesRelativeToDecode maps song times onto range-decoded buffer', () => {
  const rel = snippetTimesRelativeToDecode(12, 18, 10.5)
  assert.equal(rel.trimStartSec, 1.5)
  assert.equal(rel.trimEndSec, 7.5)
})

test('rangeResponseByteStartAligned rejects misaligned Content-Range', () => {
  assert.equal(rangeResponseByteStartAligned('bytes 0-99999/5000000', 2_370_000), false)
  assert.equal(rangeResponseByteStartAligned('bytes 2360000-2460000/5000000', 2_370_000), true)
})

test('snippetWindowFitsDecodedBuffer requires decoded span to cover trim end', () => {
  assert.equal(snippetWindowFitsDecodedBuffer(8, 10.5, 12, 18), true)
  assert.equal(snippetWindowFitsDecodedBuffer(5, 10.5, 12, 18), false)
})

function mockAudioBuffer(durationSec: number, sampleRate = 44_100): AudioBuffer {
  const length = Math.ceil(durationSec * sampleRate)
  const channel = new Float32Array(length)
  return {
    duration: length / sampleRate,
    length,
    sampleRate,
    numberOfChannels: 1,
    getChannelData: () => channel,
    copyToChannel: (src: Float32Array) => { channel.set(src) },
  } as AudioBuffer
}

function range206(byteStart: number, byteEnd: number, total: number, body: ArrayBuffer) {
  return new Response(body, {
    status: 206,
    headers: { 'Content-Range': `bytes ${byteStart}-${byteEnd}/${total}` },
  })
}

test('fetchAndDecodeAudioSnippet falls back to full-file trim when range Content-Range is misaligned', async () => {
  let fullFetches = 0
  const fetchImpl = async (_url: string, init?: RequestInit) => {
    const range = (init?.headers as Record<string, string> | undefined)?.Range
    if (!range) {
      fullFetches += 1
      return new Response(new ArrayBuffer(200), { status: 200 })
    }
    return range206(0, 99, 5_000_000, new ArrayBuffer(100))
  }

  const decodeAudioData = async (raw: ArrayBuffer) => {
    if (raw.byteLength === 100) return mockAudioBuffer(8)
    if (raw.byteLength === 200) return mockAudioBuffer(120)
    throw new Error(`unexpected decode size ${raw.byteLength}`)
  }

  const buffer = await fetchAndDecodeAudioSnippet(
    'https://audio.trymargo.com/Margo/audio/x.mp3',
    45,
    50,
    undefined,
    undefined,
    { fetch: fetchImpl as typeof fetch, decodeAudioData },
  )

  assert.equal(fullFetches, 1)
  assert.ok(Math.abs(buffer.duration - 5) < 0.07)
})

test('fetchAndDecodeAudioSnippet full-file path trims requested song window', async () => {
  const fetchImpl = async (_url: string, init?: RequestInit) => {
    const range = (init?.headers as Record<string, string> | undefined)?.Range
    if (!range) return new Response(new ArrayBuffer(200), { status: 200 })
    return range206(870_000, 920_000, 5_000_000, new ArrayBuffer(100))
  }

  const decodeAudioData = async (raw: ArrayBuffer) => {
    if (raw.byteLength === 100) return mockAudioBuffer(8)
    return mockAudioBuffer(120)
  }

  const buffer = await fetchAndDecodeAudioSnippet(
    'https://audio.trymargo.com/Margo/audio/x.mp3',
    45,
    50,
    undefined,
    undefined,
    { fetch: fetchImpl as typeof fetch, decodeAudioData },
  )
  assert.ok(Math.abs(buffer.duration - 5) < 0.07)
})

test('fetchAndDecodeAudioSnippet errors when full song cannot cover snippet end', async () => {
  const fetchImpl = async () => new Response(new ArrayBuffer(80), { status: 200 })
  const decodeAudioData = async () => mockAudioBuffer(30)

  await assert.rejects(
    () => fetchAndDecodeAudioSnippet(
      'https://audio.trymargo.com/Margo/audio/x.mp3',
      45,
      50,
      undefined,
      undefined,
      { fetch: fetchImpl as typeof fetch, decodeAudioData },
    ),
    /could not verify the audio clip/i,
  )
})

test('fetchAndDecodeAudioSnippet rejects oversized full-file downloads', async () => {
  const fetchImpl = async () => new Response(new ArrayBuffer(EXPORT_FULL_AUDIO_MAX_BYTES + 1), { status: 200 })
  const decodeAudioData = async () => mockAudioBuffer(120)

  await assert.rejects(
    () => fetchAndDecodeAudioSnippet(
      'https://audio.trymargo.com/Margo/audio/x.mp3',
      1,
      4,
      undefined,
      undefined,
      { fetch: fetchImpl as typeof fetch, decodeAudioData },
    ),
    /too large to verify/i,
  )
})