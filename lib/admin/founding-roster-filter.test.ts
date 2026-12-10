import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  foundingRowMatchesStatusFilter,
  parseFoundingRosterStatusFilter,
} from './founding-roster-filter.ts'

describe('founding roster status filter', () => {
  test('parse defaults to all', () => {
    assert.equal(parseFoundingRosterStatusFilter(null), 'all')
    assert.equal(parseFoundingRosterStatusFilter('nope'), 'all')
    assert.equal(parseFoundingRosterStatusFilter('active'), 'active')
    assert.equal(parseFoundingRosterStatusFilter('ended'), 'ended')
  })

  test('active filter includes sealed', () => {
    assert.equal(foundingRowMatchesStatusFilter('active', 'active'), true)
    assert.equal(foundingRowMatchesStatusFilter('sealed', 'active'), true)
    assert.equal(foundingRowMatchesStatusFilter('ended', 'active'), false)
  })

  test('ended filter is exact', () => {
    assert.equal(foundingRowMatchesStatusFilter('ended', 'ended'), true)
    assert.equal(foundingRowMatchesStatusFilter('active', 'ended'), false)
  })
})