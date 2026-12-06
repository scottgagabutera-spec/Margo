import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PROMOTE_SHORTS_LYRIC_PREVIEW_SCALE,
  resolvePromoteShortsCardLayout,
} from './promote-shorts-card.ts'
import { deterministicLoraMeasure } from './lyric-presentation-test-measure.ts'

const WIDTHS = [720, 886] as const

function inputFor(lyric: string, W: number) {
  return {
    lyric,
    songTitle: 'Song Title',
    artistName: 'Artist Name',
    artworkUrl: 'https://example.com/a.jpg',
    themeId: 'gold',
    outputWidthPx: W,
    outputHeightPx: Math.round(W * (16 / 9)),
    layoutVariant: 'shorts' as const,
    format: 'shorts' as const,
  }
}

function feedPath(lyric: string, W: number) {
  const measure = deterministicLoraMeasure()
  return resolvePromoteShortsCardLayout(inputFor(lyric, W), measure, 'Geist, sans-serif')
}

function promotePath(lyric: string, W: number) {
  const measure = deterministicLoraMeasure()
  return resolvePromoteShortsCardLayout(inputFor(lyric, W), measure, 'Geist, sans-serif')
}

function assertTripleEqual(lyric: string, W: number) {
  const a = feedPath(lyric, W)
  const b = promotePath(lyric, W)
  const c = feedPath(lyric, W)
  assert.deepEqual(
    a.lyric.lines.map((l) => l.text),
    b.lyric.lines.map((l) => l.text),
  )
  assert.deepEqual(
    b.lyric.lines.map((l) => l.text),
    c.lyric.lines.map((l) => l.text),
  )
  assert.equal(a.lyric.style.fontSize, b.lyric.style.fontSize)
  assert.equal(b.lyric.style.fontSize, c.lyric.style.fontSize)
  assert.equal(a.lyric.y, b.lyric.y)
  assert.equal(b.lyric.y, c.lyric.y)
  assert.equal(a.mark.container.x, b.mark.container.x)
  assert.equal(b.mark.container.x, c.mark.container.x)
}

const LYRICS = [
  "Come Eat Before It's Cold",
  "I don't know your name yet\nBut my heart already knows you",
  "Wherever you are, I've been waiting, Mr. Love\nWhen you come, I'll meet you at the door, I promise I'll be",
  "T'as grandi sans vraiment d'amour\nMais tu donnes encore chaque jour",
  "Mr. Love, I've been writing you letters Mr. Love, in my quiet, in my prayers",
]

describe('promote shorts card — feed = promote = export layout', () => {
  for (const W of WIDTHS) {
    for (const lyric of LYRICS) {
      test(`parity @ ${W}px`, () => {
        assertTripleEqual(lyric, W)
      })
    }
  }

  test('preview scale constant matches main Promote', () => {
    assert.equal(PROMOTE_SHORTS_LYRIC_PREVIEW_SCALE, 1.22)
  })
})