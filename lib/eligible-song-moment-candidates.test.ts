import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  assertEligibleSongCursorPair,
  rpcFunctionMissing,
} from './eligible-song-moment-candidates.ts'

test('cursor contract rejects half-set cursor', () => {
  assert.throws(
    () => assertEligibleSongCursorPair('2026-01-01T00:00:00Z', null),
    /both be null or both set/,
  )
  assert.throws(
    () => assertEligibleSongCursorPair(null, '550e8400-e29b-41d4-a716-446655440000'),
    /both be null or both set/,
  )
  assert.doesNotThrow(() => assertEligibleSongCursorPair(null, null))
})

test('rpcFunctionMissing only for missing function codes', () => {
  assert.equal(rpcFunctionMissing({ code: '42883', message: 'x' }), true)
  assert.equal(rpcFunctionMissing({ code: 'PGRST202', message: 'x' }), true)
  assert.equal(rpcFunctionMissing({ message: 'could not find the function list_eligible_song_moments' }), true)
  assert.equal(rpcFunctionMissing({ code: '42501', message: 'permission denied' }), false)
  assert.equal(rpcFunctionMissing({ code: '57014', message: 'timeout' }), false)
})

test('keyset ties: same created_at, deterministic id order, no skip/repeat', () => {
  type Row = { id: string; createdAt: string }
  const t = '2026-06-01T12:00:00Z'
  const all: Row[] = ['c', 'b', 'a', 'd'].map((id) => ({ id, createdAt: t }))
    .sort((x, y) => (x.id < y.id ? 1 : -1))
  const pageSize = 2
  const seen = new Set<string>()
  let cursor: Row | null = null
  for (let page = 0; page < 5; page++) {
    const pageRows = all.filter((r) => {
      if (!cursor) return true
      return r.createdAt < cursor.createdAt
        || (r.createdAt === cursor.createdAt && r.id < cursor.id)
    }).slice(0, pageSize)
    if (!pageRows.length) break
    for (const r of pageRows) {
      assert.equal(seen.has(r.id), false)
      seen.add(r.id)
    }
    cursor = pageRows[pageRows.length - 1]
  }
  assert.equal(seen.size, 4)
})
