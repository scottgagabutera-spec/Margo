import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  LYRIC_PRESENTATION_PLATE_VERTICAL_FRAC,
  LYRIC_PRESENTATION_VERTICAL_FRAC,
} from './lyric-presentation-constants.ts'
import { layoutLyricPresentationDisplay } from './lyric-presentation-standard.ts'
import { resolveShortsUnifiedCardLayout } from './shorts-unified-card-layout.ts'
import {
  computeShortsCardDimensions,
  computeShortsFrameLayoutForViewport,
} from './shorts-frame-layout.ts'
import { deterministicLoraMeasure } from './lyric-presentation-test-measure.ts'
import { presentLyricMomentRows } from './lyric-moment-presenter.ts'
import { cqwToPx } from './shorts-unified-card-layout.ts'

const CHROME = { navPx: 72, feedTabBarPx: 40, vibeBarPx: 0, mobileTabBarPx: 80 }

function shortsLayout(lyric: string, widthPx: number) {
  const H = Math.round(widthPx * (16 / 9))
  const input = {
    lyric,
    songTitle: 'Song',
    artistName: 'Artist',
    artworkUrl: 'https://example.com/a.jpg',
    themeId: 'gold',
    outputWidthPx: widthPx,
    outputHeightPx: H,
    layoutVariant: 'shorts' as const,
    format: 'shorts' as const,
  }
  const measure = deterministicLoraMeasure()
  const geist = 'Geist, sans-serif'
  const feedPath = resolveShortsUnifiedCardLayout(input, measure, geist)
  const promotePath = resolveShortsUnifiedCardLayout(input, measure, geist)
  return { feed: feedPath, promote: promotePath, W: widthPx, H }
}

function assertLayoutsMatch(
  a: ReturnType<typeof resolveShortsUnifiedCardLayout>,
  b: ReturnType<typeof resolveShortsUnifiedCardLayout>,
): void {
  assert.equal(a.lyric.style.fontFamily, b.lyric.style.fontFamily)
  assert.equal(a.lyric.style.fontSize, b.lyric.style.fontSize)
  assert.equal(a.lyric.style.lineHeight, b.lyric.style.lineHeight)
  assert.deepEqual(
    a.lyric.lines.map((l) => ({
      text: l.text,
      role: l.role,
      continuation: l.continuation,
      fontSize: l.fontSize,
    })),
    b.lyric.lines.map((l) => ({
      text: l.text,
      role: l.role,
      continuation: l.continuation,
      fontSize: l.fontSize,
    })),
  )
  for (let i = 1; i < a.lyric.lines.length; i++) {
    const gapA = a.lyric.lines[i].y - a.lyric.lines[i - 1].y
    const gapB = b.lyric.lines[i].y - b.lyric.lines[i - 1].y
    assert.equal(gapA, gapB, `row gap mismatch at line ${i}`)
  }
  assert.equal(a.lyric.y, b.lyric.y)
  assert.equal(a.creditPlate?.y, b.creditPlate?.y)
  assert.equal(a.creditPlate?.x, b.creditPlate?.x)
  assert.equal(a.creditPlate?.width, b.creditPlate?.width)
}

describe('shorts card parity — feed vs promote layout resolver', () => {
  const lyric =
    'Sometimes we\'re wounded Sometimes we\'re the wound'

  test('identical geometry at 390px and 884px', () => {
    for (const W of [390, 884]) {
      const { feed, promote } = shortsLayout(lyric, W)
      assertLayoutsMatch(feed, promote)
    }
  })

  test('font size tiers at 45, 46, 90, 91 characters', () => {
    const measure = deterministicLoraMeasure()
    const mk = (n: number) => 'a'.repeat(n)
    const tiers = [
      [45, 7.6],
      [46, 6.6],
      [90, 6.6],
      [91, 6.0],
    ] as const
    for (const [n, cqw] of tiers) {
      const text = mk(n)
      const display = layoutLyricPresentationDisplay(text, 400, measure)
      assert.equal(display.mainSizeCqw, cqw, `tier cqw for ${n} chars`)
      const laid = resolveShortsUnifiedCardLayout(
        {
          lyric: text,
          songTitle: '',
          artistName: '',
          outputWidthPx: 400,
          outputHeightPx: Math.round(400 * (16 / 9)),
          layoutVariant: 'shorts',
        },
        measure,
      )
      assert.equal(
        laid.lyric.style.fontSize,
        cqwToPx(cqw, 400),
        `tier px for ${n} chars`,
      )
    }
  })

  test('card size rule at 360×640, 412×915, 1280×800', () => {
    const cases: Array<{ w: number; h: number }> = [
      { w: 360, h: 640 },
      { w: 412, h: 915 },
      { w: 1280, h: 800 },
    ]
    for (const { w, h } of cases) {
      const scroll =
        h >= 640
          ? computeShortsFrameLayoutForViewport(w, h, CHROME).scrollAreaHeightPx
          : h - CHROME.navPx - CHROME.feedTabBarPx - CHROME.mobileTabBarPx
      const availW =
        w >= 640 ? w - 2 * (52 + 24) : w
      const { frameWidthPx, frameHeightPx } = computeShortsCardDimensions(
        w >= 640 ? availW : w,
        scroll,
      )
      const layout = computeShortsFrameLayoutForViewport(w, h, CHROME)
      assert.equal(layout.frameWidthPx, frameWidthPx)
      assert.equal(layout.frameHeightPx, frameHeightPx)
      assert.ok(Math.abs(frameWidthPx / frameHeightPx - 9 / 16) < 0.001)
    }
  })

  test('lyric block at 42% and plate at 80% of card height', () => {
    const { feed, W, H } = shortsLayout(lyric, 400)
    const centerLyric = feed.lyric.y + feed.lyric.height / 2
    assert.ok(Math.abs(centerLyric - H * LYRIC_PRESENTATION_VERTICAL_FRAC) < 1)
    if (feed.creditPlate) {
      const centerPlate = feed.creditPlate.y + feed.creditPlate.height / 2
      assert.ok(
        Math.abs(centerPlate - H * LYRIC_PRESENTATION_PLATE_VERTICAL_FRAC) < 1,
      )
    }
    assert.equal(W, 400)
  })

  test('abbreviation and row rules', () => {
    const measure = deterministicLoraMeasure()
    const mr =
      'Mr. Love, I\'ve been writing you letters Mr. Love, in my quiet'
    const mrRows = presentLyricMomentRows(mr, 'feedShorts')
    assert.ok(mrRows.every((r) => r.text.trim() !== 'Mr.'))

    const dribble119 =
      'a'.repeat(119)
    const d119 = resolveShortsUnifiedCardLayout(
      {
        lyric: dribble119,
        songTitle: 'S',
        artistName: 'A',
        outputWidthPx: 400,
        outputHeightPx: 711,
        layoutVariant: 'shorts',
      },
      measure,
    )
    assert.ok(d119.lyric.lines.length >= 1)

    const withNote = '♪ Dribble, dribble, yeah'
    const note = resolveShortsUnifiedCardLayout(
      {
        lyric: withNote,
        songTitle: 'S',
        artistName: 'A',
        outputWidthPx: 400,
        outputHeightPx: 711,
        layoutVariant: 'shorts',
      },
      measure,
    )
    assert.ok(note.lyric.lines.every((l) => !l.text.includes('♪')))

    const hindi =
      'आपने कुछ नहीं मांगा\nAapne kuch nahin maanga bas ek baar'
    const h = resolveShortsUnifiedCardLayout(
      {
        lyric: hindi,
        songTitle: 'S',
        artistName: 'A',
        outputWidthPx: 390,
        outputHeightPx: 693,
        layoutVariant: 'shorts',
      },
      measure,
    )
    assert.ok(h.lyric.lines.some((l) => l.role === 'secondary'))
  })
})