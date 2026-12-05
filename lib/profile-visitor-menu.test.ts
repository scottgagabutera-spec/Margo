import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('visitor profile sheet copies link and opens profile report dialog', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.match(page, /Copy profile link/)
  assert.doesNotMatch(page, /Share profile[\s\S]*visitorMenuOpen/)
  assert.match(page, /ProfileReportDialog/)
  assert.doesNotMatch(page, /router\.push\('\/help'\)/)
})