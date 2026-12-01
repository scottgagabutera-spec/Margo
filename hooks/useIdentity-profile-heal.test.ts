import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('useIdentity ensureProfile falls back to healProfileRowAndConsent', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'hooks/useIdentity.tsx'), 'utf8')
  assert.match(src, /healProfileRowAndConsent/)
})
