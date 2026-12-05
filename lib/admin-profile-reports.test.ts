import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('admin reports PATCH routes profile rows with kind', () => {
  const route = fs.readFileSync('app/api/admin/post-reports/route.ts', 'utf8')
  assert.match(route, /kind === 'profile'/)
  assert.match(route, /adminStatusToProfile/)
  assert.match(route, /target_user_id/)
})

test('admin reports UI shows Profile badge and sends kind on PATCH', () => {
  const tab = fs.readFileSync('components/post-reports-tab.tsx', 'utf8')
  assert.match(tab, />Profile</)
  assert.match(tab, /kind/)
})