import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCount } from './format-count.ts'

test('formatCount compact rules', () => {
  assert.equal(formatCount(999), '999')
  assert.equal(formatCount(1200), '1.2K')
  assert.equal(formatCount(10_000), '10K')
  assert.equal(formatCount(100_000), '100K')
  assert.equal(formatCount(1_200_000), '1.2M')
  assert.equal(formatCount(12_000_000), '12M')
})