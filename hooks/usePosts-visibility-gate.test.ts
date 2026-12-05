import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('usePosts does not show full feed before visibility ready', async () => {
  const src = await readFile(new URL('./usePosts.ts', import.meta.url), 'utf8')
  const block = src.slice(src.indexOf('const visiblePosts'), src.indexOf('const waitingOnPrivacy'))
  assert.match(block, /if \(!visibilityReady\)/)
  assert.doesNotMatch(block, /if \(posts\.length > 0\) return posts/)
  assert.match(src, /const waitingOnPrivacy = !visibilityReady/)
})