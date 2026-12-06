import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { applyResonanceDisplayInterleave } from './list-discover-resonance.ts'

test('migration defines increment triggers and list_discover_resonance_posts', () => {
  const sql = readFileSync(
    new URL('../../supabase/migrations/20261208120000_resonate_counters_and_list_discover_resonance.sql', import.meta.url),
    'utf8',
  )
  assert.match(sql, /on_post_resonate_insert/)
  assert.match(sql, /on_post_resonate_delete/)
  assert.match(sql, /greatest\(0, resonate_count - 1\)/i)
  assert.match(sql, /resonate_count = resonate_count \+ 1/)
  assert.match(sql, /list_discover_resonance_posts/)
  assert.match(sql, /security invoker/i)
  assert.match(sql, /is_private = false/)
  assert.match(sql, /on_song_resonate_insert/)
  assert.match(sql, /drop trigger if exists song_resonate_changed/)
})

test('interleave on default only', () => {
  const posts = [
    { id: '1', authorUid: 'a', username: 'a' },
    { id: '2', authorUid: 'a', username: 'a' },
    { id: '3', authorUid: 'b', username: 'b' },
  ] as Parameters<typeof applyResonanceDisplayInterleave>[1]
  assert.equal(applyResonanceDisplayInterleave('top', posts), posts)
})