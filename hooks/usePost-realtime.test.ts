import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('usePost uses unique realtime channel topic and subscribes after on()', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'hooks/usePost.ts'), 'utf8')
  assert.match(src, /channel\(`post-detail:\$\{postId\}:\$\{crypto\.randomUUID\(\)\}`\)/)
  const idxOn = src.indexOf("'postgres_changes'")
  const idxSub = src.indexOf('.subscribe()', idxOn)
  assert.ok(idxOn > 0 && idxSub > idxOn)
})