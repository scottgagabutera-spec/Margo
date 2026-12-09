import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  MEMORY_REPLIES_PAGE_SIZE,
  formatMemoryCommentsLabel,
  parseMemoryRepliesCursor,
  parseMemoryRepliesLimit,
  sliceMemoryRepliesPage,
} from './memory/replies-page.ts'

describe('memory replies pagination', () => {
  it('caps limit at 20', () => {
    assert.equal(parseMemoryRepliesLimit(null), MEMORY_REPLIES_PAGE_SIZE)
    assert.equal(parseMemoryRepliesLimit('20'), 20)
    assert.equal(parseMemoryRepliesLimit('99'), 20)
    assert.equal(parseMemoryRepliesLimit('0'), 1)
  })

  it('parses composite cursor', () => {
    assert.equal(parseMemoryRepliesCursor(null), null)
    assert.equal(parseMemoryRepliesCursor('  '), null)
    assert.deepEqual(parseMemoryRepliesCursor('2026-12-08T00:00:00.000Z|abc'), {
      createdAt: '2026-12-08T00:00:00.000Z',
      id: 'abc',
    })
  })

  it('slices page with hasMore and nextCursor', () => {
    const rows = Array.from({ length: 21 }, (_, i) => ({
      id: String(i),
      created_at: `2026-12-0${1 + Math.floor(i / 10)}T00:00:${String(i).padStart(2, '0')}.000Z`,
    }))
    const { page, hasMore, nextCursor } = sliceMemoryRepliesPage(rows, 20)
    assert.equal(page.length, 20)
    assert.equal(hasMore, true)
    assert.equal(nextCursor, `${page[19].created_at}|${page[19].id}`)
  })

  it('singular comment label', () => {
    assert.equal(formatMemoryCommentsLabel(0), '0 comments')
    assert.equal(formatMemoryCommentsLabel(1), '1 comment')
    assert.equal(formatMemoryCommentsLabel(2), '2 comments')
    assert.equal(formatMemoryCommentsLabel(1200), '1.2K comments')
  })
})

describe('memories replies GET route', () => {
  it('uses cursor, limit 20, and returns hasMore', () => {
    const route = fs.readFileSync('app/api/memories/[id]/replies/route.ts', 'utf8')
    assert.match(route, /searchParams\.get\('cursor'\)/)
    assert.match(route, /searchParams\.get\('limit'\)/)
    assert.match(route, /parseMemoryRepliesLimit|MEMORY_REPLIES_PAGE_SIZE/)
    assert.match(route, /hasMore/)
    assert.match(route, /nextCursor/)
    assert.match(route, /\.limit\(limit \+ 1\)/)
    assert.match(route, /order\('id'/)
    assert.match(route, /id\.lt\./)
  })
})