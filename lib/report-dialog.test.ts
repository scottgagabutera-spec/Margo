import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('shared ReportDialog uses sending state and 55% scrim', () => {
  const src = fs.readFileSync('components/report-dialog.tsx', 'utf8')
  assert.match(src, /REPORT_REASON_LABELS/)
  assert.match(src, /We will review it\./)
  assert.match(src, /margo-report-dialog__thanks-title/)
  assert.match(src, /margo-report-dialog__scrim/)
  const css = fs.readFileSync('app/globals.css', 'utf8')
  assert.match(css, /\.margo-report-dialog__scrim[\s\S]*0\.55/)
  assert.match(css, /\.margo-report-dialog__panel[\s\S]*max-width:\s*360px/)
  assert.doesNotMatch(src, /type="radio"/)
  assert.doesNotMatch(src, /ChevronRight/)
})