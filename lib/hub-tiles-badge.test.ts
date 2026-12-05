import assert from 'node:assert/strict'
import test from 'node:test'
import { hubTileBadgeLabel } from './hub/tiles.ts'

test('hub badges hidden at zero', () => {
  assert.equal(hubTileBadgeLabel(0), '')
})

test('hub badges cap at 99+', () => {
  assert.equal(hubTileBadgeLabel(24), '24')
  assert.equal(hubTileBadgeLabel(100), '99+')
})
