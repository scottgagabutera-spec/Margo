import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  derivePromotePublishingSheetState,
  isPromotePublishBusy,
  partialPublishCtaLabel,
} from './promote-publishing-sheet-state.ts'

test('publish busy excludes approve and reject', () => {
  assert.equal(isPromotePublishBusy('Approving…'), false)
  assert.equal(isPromotePublishBusy('Creating Moment…'), true)
})

test('derive sheet tracks video percent from busy text', () => {
  const state = derivePromotePublishingSheetState({
    busy: 'Creating Moment 62%',
    publishYouTube: true,
    publishTikTok: false,
  })
  assert.equal(state.open, true)
  assert.equal(state.videoPercent, 62)
})

test('partial CTA suggests TikTok after YouTube', () => {
  const label = partialPublishCtaLabel([
    { platform: 'youtube', status: 'published' },
    { platform: 'tiktok', status: 'pending' },
  ])
  assert.equal(label, 'Also publish to TikTok')
})