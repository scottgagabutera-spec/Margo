import assert from 'node:assert/strict'
import test from 'node:test'
import { parseFeedShortsEnabledEnv } from './feed-shorts-enabled.ts'

test('feed shorts env default off', () => {
  assert.equal(parseFeedShortsEnabledEnv(undefined), false)
  assert.equal(parseFeedShortsEnabledEnv(''), false)
  assert.equal(parseFeedShortsEnabledEnv('false'), false)
})

test('feed shorts env on values', () => {
  assert.equal(parseFeedShortsEnabledEnv('true'), true)
  assert.equal(parseFeedShortsEnabledEnv('1'), true)
  assert.equal(parseFeedShortsEnabledEnv(' yes '), true)
})

test('feed page references env helper', async () => {
  const src = await import('node:fs/promises').then((fs) =>
    fs.readFile(new URL('../app/feed/page.tsx', import.meta.url), 'utf8'),
  )
  assert.match(src, /isFeedShortsComingSoon\(/)
  assert.doesNotMatch(src, /FEED_SHORTS_COMING_SOON\s*=\s*true/)
})