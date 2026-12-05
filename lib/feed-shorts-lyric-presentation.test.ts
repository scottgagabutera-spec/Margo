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

  test('does not shatter Title Case line', () => {
    const line = 'The Old Song Still Moves With The Wind'
    const parts = splitLongPrimaryAtCapitalBoundaries(line)
    assert.deepEqual(parts, [line])
    const rows = parseFeedShortsLyricRows(line)
    assert.equal(rows.length, 1)
    assert.equal(rows[0].text, line)
  })

  test('keeps lowercase sentence intact', () => {
    const line = 'She still left, that kind of love you never forget'
    const parts = splitLongPrimaryAtCapitalBoundaries(line)
    assert.deepEqual(parts, [line])
  })

  test('splits inline Hindi + Latin on one physical line', () => {
    const rows = parseFeedShortsLyricRows('वो कभी नहीं गया Wo kabhi nahin gaya')
    assert.equal(rows.length, 2)
    assert.equal(rows[0].role, 'primary')
    assert.match(rows[0].text, /नहीं गया/)
    assert.equal(rows[1].role, 'auxiliary')
    assert.equal(rows[1].text, 'Wo kabhi nahin gaya')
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