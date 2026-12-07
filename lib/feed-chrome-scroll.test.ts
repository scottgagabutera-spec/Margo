import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveFeedChromeMode } from './feed-chrome-scroll.ts'

test('resolveFeedChromeMode: full at top', () => {
  assert.equal(resolveFeedChromeMode(0, 0, 'hidden'), 'full')
  assert.equal(resolveFeedChromeMode(8, 20, 'hidden'), 'full')
})

test('resolveFeedChromeMode: hide after threshold on scroll down', () => {
  assert.equal(resolveFeedChromeMode(120, 12, 'full'), 'hidden')
  assert.equal(resolveFeedChromeMode(120, 8, 'full'), 'full')
})

test('resolveFeedChromeMode: scroll up restores full chrome until top', () => {
  assert.equal(resolveFeedChromeMode(200, -10, 'hidden'), 'full')
  assert.equal(resolveFeedChromeMode(40, -12, 'hidden'), 'full')
  assert.equal(resolveFeedChromeMode(0, -4, 'hidden'), 'full')
})