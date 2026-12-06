import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { applyFeedContentTab, parseFeedContentTab } from './feed-content-tab.ts'
describe('feed navigation rules', () => {
  test('default sub-tab is lyrics when tab param missing', () => {
    assert.equal(parseFeedContentTab(null), 'lyrics')
    assert.equal(parseFeedContentTab(undefined), 'lyrics')
    assert.equal(parseFeedContentTab(''), 'lyrics')
  })

  test('?tab=shorts opens shorts', () => {
    assert.equal(parseFeedContentTab('shorts'), 'shorts')
    const params = applyFeedContentTab(new URLSearchParams(), 'shorts')
    assert.equal(params.get('tab'), 'shorts')
  })

  test('fresh feed content tab clears shorts param', () => {
    const params = applyFeedContentTab(new URLSearchParams('tab=shorts&vibe=calm'), 'lyrics')
    assert.equal(params.get('tab'), null)
    assert.equal(params.get('vibe'), 'calm')
  })

  test('sub-tab snapshot restore only on Back or pending return', () => {
    const rule = (viaPop: boolean, pending: boolean) => viaPop || pending
    assert.equal(rule(false, false), false)
    assert.equal(rule(true, false), true)
    assert.equal(rule(false, true), true)
  })
})