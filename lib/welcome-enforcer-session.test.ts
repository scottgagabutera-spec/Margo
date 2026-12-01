import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('welcome enforcer does not gate on sessionStorage', () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), 'components/welcome-onboarding-enforcer.tsx'),
    'utf8',
  )
  assert.equal(src.includes('sessionStorage'), false)
  assert.equal(src.includes('margo-welcome-enforcer-session'), false)
})
