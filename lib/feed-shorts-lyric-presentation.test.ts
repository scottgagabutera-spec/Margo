import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  isLikelyAuxiliaryScriptLine,
  parseFeedShortsLyricRows,
  splitLongPrimaryAtCapitalBoundaries,
} from './feed-shorts-lyric-parse.ts'

describe('parseFeedShortsLyricRows', () => {
  test('keeps intentional newlines and script', () => {
    const rows = parseFeedShortsLyricRows('Hello\nworld')
    assert.equal(rows.length, 2)
    assert.equal(rows[0].text, 'Hello')
    assert.equal(rows[1].text, 'world')
  })

  test('splits parenthetical gloss onto auxiliary row', () => {
    const rows = parseFeedShortsLyricRows('光る (hikaru)')
    assert.equal(rows[0].text, '光る')
    assert.equal(rows[0].role, 'primary')
    assert.equal(rows[1].text, 'hikaru')
    assert.equal(rows[1].role, 'auxiliary')
  })

  test('roman line after non-latin is auxiliary', () => {
    const rows = parseFeedShortsLyricRows('光る未来\nhikaru mirai')
    assert.equal(rows[1].role, 'auxiliary')
  })

  test('splits long line at interior capital boundary', () => {
    const rows = parseFeedShortsLyricRows('Not every harvest comes on time Still you kept believing')
    assert.ok(rows.length >= 2)
    assert.equal(rows[0].text, 'Not every harvest comes on time')
    assert.equal(rows[1].text, 'Still you kept believing')
    assert.equal(rows[0].role, 'primary')
    assert.equal(rows[1].role, 'primary')
  })

  test('does not split before I-word after lowercase', () => {
    const parts = splitLongPrimaryAtCapitalBoundaries('when I finally found the courage to say what I mean tonight')
    assert.equal(parts.length, 1)
  })
})

describe('isLikelyAuxiliaryScriptLine', () => {
  test('latin-only lines qualify', () => {
    assert.equal(isLikelyAuxiliaryScriptLine('hikaru'), true)
  })
  test('mixed script primary does not', () => {
    assert.equal(isLikelyAuxiliaryScriptLine('光る'), false)
  })
})