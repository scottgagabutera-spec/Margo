import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('usePost registers postgres_changes before subscribe', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'hooks/usePost.ts'), 'utf8')
  const idxOn = src.indexOf("channel.on(\n      'postgres_changes'")
  const idxSub = src.indexOf('channel.subscribe()', idxOn)
  assert.ok(idxOn > 0 && idxSub > idxOn)
})