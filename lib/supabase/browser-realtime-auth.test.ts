import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('browser client syncs JWT to Realtime on token change', () => {
  const src = fs.readFileSync('lib/supabase/client.ts', 'utf8')
  assert.match(src, /realtime\.setAuth/)
  assert.match(src, /syncRealtimeAuth\(\)/)
  assert.match(src, /ensureBrowserRealtimeAuth/)
})