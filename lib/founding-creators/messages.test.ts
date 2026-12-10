import assert from 'node:assert/strict'
import test from 'node:test'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'

const LIFECYCLE_KEYS = ['welcome', 'program_ended', 'reactivated'] as const

test('founding lifecycle DM copy avoids em dashes', () => {
  for (const key of LIFECYCLE_KEYS) {
    assert.doesNotMatch(
      FOUNDING_CREATOR_MESSAGES[key],
      /—/,
      `expected no em dash in ${key}`,
    )
  }
})

test('legacy welcome body with em dash differs from current copy', () => {
  const legacy =
    'Welcome to Founding Creators — share a lyric each week and help shape Margo. We are glad you are here.'
  assert.notEqual(FOUNDING_CREATOR_MESSAGES.welcome, legacy)
  assert.match(legacy, /—/)
})