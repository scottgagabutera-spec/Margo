import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('ReportDialog shows sending state without chevrons', () => {
  const src = fs.readFileSync('components/report-dialog.tsx', 'utf8')
  assert.doesNotMatch(src, /ChevronRightIcon/)
  assert.match(src, /Sending\.\.\./)
  assert.match(src, /MIN_SENDING_MS = 400/)
  assert.match(src, /MargoInlineSpinner/)
  assert.match(src, /margo-report-dialog__thanks-title/)
})