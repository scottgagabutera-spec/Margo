import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import type { TextMeasureFn } from './moment-export/layout/types.ts'
import {
  countPrimaryLyricCharacters,
  FEED_SHORTS_AUX_GAP_EM,
  FEED_SHORTS_LYRIC_LINE_HEIGHT,
  feedShortsLyricSizeTierCqw,
  layoutFeedShortsLyricDisplayRows,
  sourceRowCountFromLyric,
} from './feed-shorts-lyric-layout.ts'

const mockMeasure: TextMeasureFn = (text, _font) => text.length * 7.2

describe('spacing constants', () => {
  test('uniform line-height and aux gap only on secondary', () => {
    assert.equal(FEED_SHORTS_LYRIC_LINE_HEIGHT, 1.28)
    assert.equal(FEED_SHORTS_AUX_GAP_EM, 0.25)
  })
})

describe('feedShortsLyricSizeTierCqw', () => {
  test('tier boundaries', () => {
    assert.equal(feedShortsLyricSizeTierCqw(45), 7.6)
    assert.equal(feedShortsLyricSizeTierCqw(46), 6.6)
    assert.equal(feedShortsLyricSizeTierCqw(90), 6.6)
    assert.equal(feedShortsLyricSizeTierCqw(91), 6.0)
  })
})

describe('line breaks from data', () => {
  test('intentional newlines stay separate source rows', () => {
    const rows = sourceRowCountFromLyric('Not every harvest\ncomes on time\nStill you kept believing')
    assert.equal(rows.length, 3)
    assert.equal(rows[0].text, 'Not every harvest')
    assert.equal(rows[2].text, 'Still you kept believing')
  })

  test('layout emits one display row per fitting source line', () => {
    const { rows } = layoutFeedShortsLyricDisplayRows(
      'Not every harvest\ncomes on time',
      360,
      mockMeasure,
    )
    assert.ok(rows.length >= 2)
    assert.equal(rows[0].continuation, false)
    assert.equal(rows[0].text, 'Not every harvest')
    assert.ok(rows.some((r) => r.text === 'comes on time'))
  })
})

describe('countPrimaryLyricCharacters', () => {
  test('counts primary only', () => {
    const lyric = '光る未来\nhikaru mirai'
    const parsed = sourceRowCountFromLyric(lyric)
    const aux = parsed.find((r) => r.role === 'auxiliary')
    assert.ok(aux)
    const primaryOnly = parsed.filter((r) => r.role === 'primary').reduce((n, r) => n + r.text.length, 0)
    assert.equal(countPrimaryLyricCharacters(lyric), primaryOnly)
  })
})