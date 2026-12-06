import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutFeedShortsLyric } from './feed-shorts-lyric-layout.ts'
import {
  LYRIC_PRESENTATION_SIZE_STEPS_CQW,
  layoutLyricPresentationDisplay,
  lyricPresentationContentWidthPx,
  lyricPresentationSizeTierCqw,
} from './lyric-presentation-standard.ts'
import { presentLyricTextShortsStandard } from './moment-export/layout/text-layout.ts'
import { deterministicLoraMeasure } from './lyric-presentation-test-measure.ts'
import type { TextMeasureFn } from './moment-export/layout/types.ts'
import {
  countPrimaryLyricCharacters,
  FEED_SHORTS_MAX_PRESENT_ROWS,
  presentLyricMomentRows,
} from './lyric-moment-presenter.ts'

const DRIBBLE =
  '♪ Dribble, dribble, yeah. Dribble, dribble, yeah. Yeah. Faster more, you caught my eye. Now you\'re mine. Tonight we vibe'

const MR_LOVE =
  'Mr. Love, I\'ve been writing you letters Mr. Love, in my quiet, in my prayers Mr. Love, I\'m not rushing Just believing that you\'re somewhere'

const HINDI_GHAR =
  'आपने कुछ नहीं मांगा बस एक बार आने को कहा\nAapne kuch nahin maanga bas ek baar aane ko kaha'

const SIX_ROW =
  'Something one. Something two. Something three. Something four. Something five. Something six. Something seven.'

function lineFont(line: { fontSizePx: number; fontStyle: string; role: string }): string {
  return `${line.fontStyle} ${line.fontSizePx}px Lora, serif`
}

function assertWidthsFit(
  lines: Array<{ text: string; fontSizePx: number; fontStyle: 'normal' | 'italic'; role: string }>,
  frameWidthPx: number,
  measure: TextMeasureFn,
): void {
  const maxW = lyricPresentationContentWidthPx(frameWidthPx)
  for (const line of lines) {
    if (!line.text.trim()) continue
    const w = measure(line.text, lineFont(line))
    assert.ok(
      w <= maxW + 0.5,
      `line wider than content: "${line.text}" → ${w} > ${maxW}`,
    )
  }
}

function assertTierStep(mainSizeCqw: number): void {
  assert.ok(
    (LYRIC_PRESENTATION_SIZE_STEPS_CQW as readonly number[]).includes(mainSizeCqw),
    `size ${mainSizeCqw} not one of ${LYRIC_PRESENTATION_SIZE_STEPS_CQW.join(', ')}`,
  )
}

const FRAMES = [390, 1080] as const

const GOLDEN_CASES: Array<{ name: string; lyric: string; semanticCount: number }> = [
  { name: 'Dribble', lyric: DRIBBLE, semanticCount: 5 },
  {
    name: 'Betrayal',
    lyric: 'Sometimes we\'re wounded Sometimes we\'re the wound',
    semanticCount: 2,
  },
  {
    name: 'Harvest',
    lyric: 'Not every harvest comes on time Still you kept believing',
    semanticCount: 2,
  },
  {
    name: 'Title Case',
    lyric: 'The Old Song Still Moves With The Wind',
    semanticCount: 1,
  },
  { name: 'Hindi Ghar', lyric: HINDI_GHAR, semanticCount: 2 },
  {
    name: 'Hindi inline Latin',
    lyric: 'वो कभी नहीं गया Wo kabhi nahin gaya',
    semanticCount: 2,
  },
  { name: 'Six row cap', lyric: SIX_ROW, semanticCount: FEED_SHORTS_MAX_PRESENT_ROWS },
  { name: 'Mr. Love', lyric: MR_LOVE, semanticCount: -1 },
]

function assertNoLoneMrRow(rows: { text: string }[]): void {
  assert.ok(rows.every((r) => r.text.trim() !== 'Mr.'))
}

describe('lyric presentation golden — feed and export parity', () => {
  const measure = deterministicLoraMeasure()

  for (const frameW of FRAMES) {
    for (const { name, lyric, semanticCount } of GOLDEN_CASES) {
      test(`${name} @ ${frameW}px — rows, tier, widths`, () => {
        const semantic = presentLyricMomentRows(lyric, 'feedShorts')
        if (semanticCount >= 0) assert.equal(semantic.length, semanticCount)
        if (name === 'Mr. Love') assertNoLoneMrRow(semantic)
        const expectedTier = lyricPresentationSizeTierCqw(countPrimaryLyricCharacters(semantic))

        const feed = layoutFeedShortsLyric(lyric, frameW, measure)
        const exportLaid = layoutLyricPresentationDisplay(lyric, frameW, measure)
        const exportText = presentLyricTextShortsStandard(lyric, frameW, measure)

        assert.equal(feed.mainSizeCqw, exportLaid.mainSizeCqw)
        assert.equal(feed.mainSizeCqw, expectedTier)
        assertTierStep(feed.mainSizeCqw)

        assert.deepEqual(
          feed.rows.map((r) => ({ text: r.text, role: r.role, continuation: r.continuation })),
          exportLaid.lines.map((r) => ({ text: r.text, role: r.role, continuation: r.continuation })),
        )

        assert.equal(exportText.fontSize, exportLaid.mainSizePx)
        assert.deepEqual(
          exportText.lines.map((l) => l.text),
          exportLaid.lines.map((l) => l.text),
        )

        assertWidthsFit(exportLaid.lines, frameW, measure)
      })
    }
  }

  test('Hindi Ghar secondary wraps when needed inside 7cqw padding @ 390px', () => {
    const measureTight = deterministicLoraMeasure(8.5)
    const laid = layoutLyricPresentationDisplay(HINDI_GHAR, 390, measureTight)
    assert.ok(laid.lines.some((l) => l.role === 'primary' && l.text.includes('मांगा')))
    assert.ok(laid.lines.some((l) => l.role === 'secondary'))
    assertWidthsFit(laid.lines, 390, measureTight)
  })
})