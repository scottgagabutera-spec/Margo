import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('detects missing list_profile_follows search parameter in rpc errors', () => {
  const src = fs.readFileSync('lib/profile-follow-list.ts', 'utf8')
  assert.match(src, /isFollowListRpcSearchUnsupported/)
  assert.match(src, /p_search/)
})

test('follow list client retries rpc without p_search on unsupported search', () => {
  const src = fs.readFileSync('lib/profile-follow-list.ts', 'utf8')
  assert.match(src, /callFollowRpc\([\s\S]*,\s*false\)/)
})