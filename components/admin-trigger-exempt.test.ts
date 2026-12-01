import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('AdminTrigger skips key listeners on sign-in and welcome', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'components/admin-trigger.tsx'), 'utf8')
  assert.match(src, /if \(isAdminTriggerExemptPath\(pathname\)\) return undefined/)
})