import assert from 'node:assert/strict'
import test from 'node:test'
import { coerceArtistLink } from './artist-links.ts'

test('coerceArtistLink rejects X field URLs that are not x.com or twitter.com', () => {
  assert.equal(coerceArtistLink('x', 'https://www.tiktok.com/@artist'), null)
  assert.equal(coerceArtistLink('x', 'https://x.com/margo'), 'https://x.com/margo')
  assert.equal(coerceArtistLink('x', 'https://twitter.com/margo'), 'https://twitter.com/margo')
  assert.equal(coerceArtistLink('x', 'margo'), 'https://x.com/margo')
})

test('coerceArtistLink rejects TikTok host on non-tiktok fields', () => {
  assert.equal(coerceArtistLink('instagram', 'https://tiktok.com/@x'), null)
  assert.equal(coerceArtistLink('tiktok', 'https://www.tiktok.com/@x'), 'https://www.tiktok.com/@x')
})