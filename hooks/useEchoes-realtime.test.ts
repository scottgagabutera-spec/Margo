import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('useEchoes uses unique realtime channel topic per mount', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'hooks/useEchoes.ts'), 'utf8')
  assert.match(src, /channel\(`echoes-\$\{postId\}:\$\{crypto\.randomUUID\(\)\}`\)/)
})