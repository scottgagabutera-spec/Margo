import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatAnswerCountCompact,
  formatCount,
  formatCountBadge,
  formatProfileStatCount,
} from './format-count.ts'

test('formatCount compact rules', () => {
  assert.equal(formatCount(999), '999')
  assert.equal(formatCount(1200), '1.2K')
  assert.equal(formatCount(10_000), '10K')
  assert.equal(formatCount(100_000), '100K')
  assert.equal(formatCount(1_200_000), '1.2M')
  assert.equal(formatCount(12_000_000), '12M')
})

test('formatCountBadge caps hub unread at 99+', () => {
  assert.equal(formatCountBadge(0), '')
  assert.equal(formatCountBadge(24), '24')
  assert.equal(formatCountBadge(100), '99+')
})

test('formatProfileStatCount placeholder and compact numerals', () => {
  assert.equal(formatProfileStatCount(null), '—')
  assert.equal(formatProfileStatCount(1200), '1.2K')
  assert.equal(formatAnswerCountCompact(1200, 'answered'), '1.2K answered')
})