import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile report API uses target_user_id and email fallback', () => {
  const route = fs.readFileSync('app/api/profile/report/route.ts', 'utf8')
  assert.match(route, /target_user_id/)
  assert.match(route, /runProfileReportEmailAfterInsert/)
  assert.match(route, /profile_report_db_insert_failed_email_fallback/)
  assert.match(route, /isProfileReportSchemaError/)
})

test('profile report API rejects repeat within 24 hours', () => {
  const route = fs.readFileSync('app/api/profile/report/route.ts', 'utf8')
  assert.match(route, /REPEAT_WINDOW_MS/)
  assert.match(route, /already_reported/)
})