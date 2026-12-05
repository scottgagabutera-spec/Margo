import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('visitor profile dots open profile report flow directly', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.match(page, /onVisitorMenuOpen=\{\(\) => setProfileReportOpen\(true\)\}/)
  assert.match(page, /ProfileReportDialog/)
  assert.doesNotMatch(page, /Copy profile link/)
})