import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutFeedShortsLyric } from './feed-shorts-lyric-layout.ts'
import { deterministicLoraMeasure } from './lyric-presentation-test-measure.ts'
import { lyricPresentationSizeTierCqw } from './lyric-presentation-constants.ts'
import {
  countPrimaryLyricCharacters,
  FEED_SHORTS_MAX_PRESENT_ROWS,
  feedShortsLyricSizeTierCqw,
  presentLyricMomentRows,
  splitLongPrimaryAtCapitalBoundaries,
} from './lyric-moment-presenter.ts'

const DRIBBLE =
  '♪ Dribble, dribble, yeah. Dribble, dribble, yeah. Yeah. Faster more, you caught my eye. Now you\'re mine. Tonight we vibe'

const MR_LOVE =
  'Mr. Love, I\'ve been writing you letters Mr. Love, in my quiet, in my prayers Mr. Love, I\'m not rushing Just believing that you\'re somewhere'

describe('presentLyricMomentRows — catalog fixtures', () => {
  test('Dribble long single line → five primary rows', () => {
    const rows = presentLyricMomentRows(DRIBBLE, 'feedShorts')
    assert.equal(rows.length, 5)
    assert.ok(rows.every((r) => r.role === 'primary'))
    assert.deepEqual(
      rows.map((r) => r.text),
      [
        'Dribble, dribble, yeah.',
        'Dribble, dribble, yeah. Yeah.',
        'Faster more, you caught my eye.',
        'Now you\'re mine.',
        'Tonight we vibe',
      ],
    )
  })

  test('Betrayal phrase — two primary rows', () => {
    const rows = presentLyricMomentRows('Sometimes we\'re wounded Sometimes we\'re the wound', 'feedShorts')
    assert.equal(rows.length, 2)
    assert.equal(rows[0].text, 'Sometimes we\'re wounded')
    assert.equal(rows[1].text, 'Sometimes we\'re the wound')
  })

  test('Harvest — capital split', () => {
    const rows = presentLyricMomentRows('Not every harvest comes on time Still you kept believing', 'feedShorts')
    assert.equal(rows.length, 2)
    assert.equal(rows[0].text, 'Not every harvest comes on time')
    assert.equal(rows[1].text, 'Still you kept believing')
  })

  test('Title Case line stays one row', () => {
    const line = 'The Old Song Still Moves With The Wind'
    assert.deepEqual(splitLongPrimaryAtCapitalBoundaries(line), [line])
    const rows = presentLyricMomentRows(line, 'feedShorts')
    assert.equal(rows.length, 1)
    assert.equal(rows[0].text, line)
  })

  test('Lowercase sentence stays one row', () => {
    const line = 'She still left, that kind of love you never forget'
    assert.deepEqual(splitLongPrimaryAtCapitalBoundaries(line), [line])
    const rows = presentLyricMomentRows(line, 'feedShorts')
    assert.equal(rows.length, 1)
  })

  test('Mr. Love — no split after Mr. abbreviation', () => {
    const rows = presentLyricMomentRows(MR_LOVE, 'feedShorts')
    assert.ok(rows.every((r) => r.text.trim() !== 'Mr.'))
    assert.ok(rows.some((r) => r.text.startsWith('Mr. Love')))
  })

  test('Hindi inline + Latin secondary', () => {
    const rows = presentLyricMomentRows('वो कभी नहीं गया Wo kabhi nahin gaya', 'feedShorts')
    assert.equal(rows.length, 2)
    assert.equal(rows[0].role, 'primary')
    assert.match(rows[0].text, /नहीं गया/)
    assert.equal(rows[1].role, 'secondary')
    assert.equal(rows[1].text, 'Wo kabhi nahin gaya')
  })
})

describe('presentLyricMomentRows — caps and tiers', () => {
  test('six row cap', () => {
    const long =
      'Something one. Something two. Something three. Something four. Something five. Something six. Something seven.'
    const rows = presentLyricMomentRows(long, 'feedShorts')
    assert.ok(rows.length > FEED_SHORTS_MAX_PRESENT_ROWS - 1)
    assert.equal(rows.length, FEED_SHORTS_MAX_PRESENT_ROWS)
  })

  test('tier boundaries', () => {
    assert.equal(feedShortsLyricSizeTierCqw(45), 7.6)
    assert.equal(feedShortsLyricSizeTierCqw(46), 6.6)
    assert.equal(feedShortsLyricSizeTierCqw(90), 6.6)
    assert.equal(feedShortsLyricSizeTierCqw(91), 6.0)
  })
})

describe('layoutFeedShortsLyric', () => {
  const measure = deterministicLoraMeasure()

  test('fixed tier from character count (no shrink)', () => {
    const lyric = 'Sometimes we\'re wounded Sometimes we\'re the wound'
    const semantic = presentLyricMomentRows(lyric, 'feedShorts')
    const expected = lyricPresentationSizeTierCqw(countPrimaryLyricCharacters(semantic))
    const { rows, mainSizeCqw } = layoutFeedShortsLyric(lyric, 390, measure)
    assert.equal(rows.length, 2)
    assert.equal(mainSizeCqw, expected)
  })
})