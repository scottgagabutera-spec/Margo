import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lyricsDraftNeedsShortsLineTip, lyricsRowNeedsShortsLineTip } from './lyrics-shorts-line-tip.ts'

test('long row triggers tip', () => {
  assert.equal(lyricsRowNeedsShortsLineTip('x'.repeat(61)), true)
})

test('two sentences trigger tip', () => {
  assert.equal(lyricsRowNeedsShortsLineTip('Hello there. And again.'), true)
})

test('draft tip when any row qualifies', () => {
  assert.equal(lyricsDraftNeedsShortsLineTip('Short\nHello there. And again.'), true)
  assert.equal(lyricsDraftNeedsShortsLineTip('Just one line'), false)
})