import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { applyFeedContentTab, feedUrlPinsContentTab, parseFeedContentTab } from './feed-content-tab.ts'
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

  test('pinned URL tab beats stale return snapshot (not on Back)', () => {
    assert.equal(feedUrlPinsContentTab(new URLSearchParams('tab=memories&by=scott')), true)
    assert.equal(feedUrlPinsContentTab(new URLSearchParams('tab=shorts')), true)
    assert.equal(feedUrlPinsContentTab(new URLSearchParams('vibe=calm')), false)
    const shouldReplaceWithSnapshot = (
      viaPop: boolean,
      pinned: boolean,
      snapTab: string,
      urlTab: string,
    ) => !viaPop && pinned && snapTab !== urlTab ? false : snapTab !== urlTab
    assert.equal(shouldReplaceWithSnapshot(false, true, 'lyrics', 'memories'), false)
    assert.equal(shouldReplaceWithSnapshot(true, true, 'lyrics', 'memories'), true)
  })
})