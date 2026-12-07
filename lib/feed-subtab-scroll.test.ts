import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  feedTopChromeScrollListenerTarget,
  readFeedSubTabScroller,
  resolveFeedSectorScrollSurface,
} from './feed-subtab-scroll.ts'
import type { FeedContentTab } from './feed-content-tab.ts'

function mountFeedDom(tabs: FeedContentTab[]) {
  document.body.innerHTML = ''
  for (const tab of tabs) {
    const pane = document.createElement('div')
    pane.setAttribute('data-margo-feed-subtab', tab)
    if (tab === 'shorts') {
      const pager = document.createElement('div')
      pager.className = 'margo-feed-shorts-pager'
      pager.scrollTop = 42
      pane.appendChild(pager)
    } else {
      pane.scrollTop = 10
    }
    document.body.appendChild(pane)
  }
}

test('feedTopChromeScrollListenerTarget: shorts returns null', () => {
  mountFeedDom(['shorts'])
  assert.equal(feedTopChromeScrollListenerTarget('shorts'), null)
})

test('feedTopChromeScrollListenerTarget: lyrics returns pane', () => {
  mountFeedDom(['lyrics'])
  const pane = readFeedSubTabScroller('lyrics')
  assert.equal(feedTopChromeScrollListenerTarget('lyrics'), pane)
})

test('resolveFeedSectorScrollSurface: shorts returns pager', () => {
  mountFeedDom(['shorts'])
  const pane = readFeedSubTabScroller('shorts')
  const pager = pane?.querySelector('.margo-feed-shorts-pager')
  assert.ok(pager instanceof HTMLElement)
  assert.equal(resolveFeedSectorScrollSurface('shorts'), pager)
})