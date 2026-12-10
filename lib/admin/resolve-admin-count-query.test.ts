import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { resolveAdminCountQuery } from './resolve-admin-count-query.ts'

describe('resolveAdminCountQuery', () => {
  test('returns count when query succeeds', () => {
    assert.equal(resolveAdminCountQuery('pending_post_reports', { count: 3, error: null }, () => {}), 3)
  })

  test('returns null and logs when query fails', () => {
    const logs: string[] = []
    const n = resolveAdminCountQuery(
      'pending_profile_reports',
      { count: null, error: { message: 'relation does not exist' } },
      (route, detail) => logs.push(`${route}: ${detail}`),
    )
    assert.equal(n, null)
    assert.match(logs[0] ?? '', /pending_profile_reports/)
  })
})