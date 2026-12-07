import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveFeedChromeMode } from './feed-chrome-scroll.ts'

test('resolveFeedChromeMode: full at top', () => {
  assert.equal(resolveFeedChromeMode(0, 0, 'hidden'), 'full')
  assert.equal(resolveFeedChromeMode(8, 20, 'tabs'), 'full')
})

test('resolveFeedChromeMode: hide after threshold on scroll down', () => {
  assert.equal(resolveFeedChromeMode(120, 12, 'full'), 'hidden')
  assert.equal(resolveFeedChromeMode(120, 8, 'full'), 'full')
})

test('resolveFeedChromeMode: scroll up reveals tabs only until top', () => {
  assert.equal(resolveFeedChromeMode(200, -10, 'hidden'), 'tabs')
  assert.equal(resolveFeedChromeMode(40, -8, 'tabs'), 'tabs')
  assert.equal(resolveFeedChromeMode(0, -4, 'tabs'), 'full')
})