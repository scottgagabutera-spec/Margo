import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  executeTestAccountCommsReset,
  previewTestAccountCommsReset,
  TestAccountResetRefusedError,
} from './test-account-reset.ts'
import { TEST_ACCOUNT_RESET_ALLOWLIST_PROFILE_IDS } from './test-account-reset-allowlist.ts'

const ALLOWED = TEST_ACCOUNT_RESET_ALLOWLIST_PROFILE_IDS[0]!
const BLOCKED = '00000000-0000-0000-0000-000000000099'

function buildResetMockAdmin(profileId: string) {
  const events: Record<string, unknown>[] = []
  const founding: Record<string, unknown>[] = [{ profile_id: profileId, status: 'active' }]
  const notifications: Record<string, unknown>[] = [
    { id: 'n1', recipient_id: profileId, type: 'founding_creator' },
    { id: 'n2', recipient_id: profileId, type: 'message' },
  ]
  const messages: Record<string, unknown>[] = [
    { id: 'm1', sender_id: 'brand', recipient_id: profileId, body: 'hi' },
  ]
  let profileFlags = { is_founding_creator: true, founding_creator_since: '2026-01-01' }

  const admin = {
    from(table: string) {
      if (table === 'founding_creator_events') {
        return {
          select(_cols: string, opts?: { count?: string; head?: boolean }) {
            return {
              eq(_f: string, pid: string) {
                if (opts?.head) {
                  const n = events.filter((e) => e.profile_id === pid).length
                  return Promise.resolve({ count: n, error: null })
                }
                return this
              },
            }
          },
          delete() {
            return {
              eq(_f: string, pid: string) {
                const before = events.length
                for (let i = events.length - 1; i >= 0; i--) {
                  if (events[i]!.profile_id === pid) events.splice(i, 1)
                }
                return Promise.resolve({ error: null, data: null, count: before - events.length })
              },
            }
          },
          insert(row: Record<string, unknown>) {
            events.push(row)
            return Promise.resolve({ error: null })
          },
        }
      }
      if (table === 'founding_creators') {
        return {
          select(_cols: string, opts?: { count?: string; head?: boolean }) {
            return {
              eq(_f: string, pid: string) {
                if (opts?.head) {
                  const n = founding.filter((e) => e.profile_id === pid).length
                  return Promise.resolve({ count: n, error: null })
                }
                return this
              },
            }
          },
          delete() {
            return {
              eq(_f: string, pid: string) {
                for (let i = founding.length - 1; i >= 0; i--) {
                  if (founding[i]!.profile_id === pid) founding.splice(i, 1)
                }
                return Promise.resolve({ error: null })
              },
            }
          },
        }
      }
      if (table === 'notifications') {
        return {
          select(_cols: string, opts?: { count?: string; head?: boolean }) {
            if (opts?.head) {
              return {
                or(_q: string) {
                  return Promise.resolve({ count: notifications.length, error: null })
                },
              }
            }
            return { or: () => this, eq: () => this, is: () => this, in: () => this }
          },
          delete() {
            return {
              or(_q: string) {
                notifications.length = 0
                return Promise.resolve({ error: null })
              },
            }
          },
        }
      }
      if (table === 'messages') {
        return {
          select(_cols: string, opts?: { count?: string; head?: boolean }) {
            if (opts?.head) {
              return {
                or(_q: string) {
                  return Promise.resolve({ count: messages.length, error: null })
                },
              }
            }
            return { or: () => this, eq: () => this }
          },
          delete() {
            return {
              or(_q: string) {
                messages.length = 0
                return Promise.resolve({ error: null })
              },
            }
          },
        }
      }
      if (table === 'profiles') {
        return {
          select() {
            return this
          },
          eq() {
            return this
          },
          async maybeSingle() {
            return { data: { id: 'brand', username: 'trymargo' }, error: null }
          },
          update(row: Record<string, unknown>) {
            profileFlags = { ...profileFlags, ...row }
            return { eq: () => Promise.resolve({ error: null }) }
          },
        }
      }
      throw new Error(`unexpected table ${table}`)
    },
    events,
    founding,
    notifications,
    messages,
    get profileFlags() {
      return profileFlags
    },
  }
  return admin
}

describe('test account reset allowlist', () => {
  test('preview refuses non-listed profile', async () => {
    const admin = buildResetMockAdmin(BLOCKED)
    await assert.rejects(
      () => previewTestAccountCommsReset(admin as never, BLOCKED),
      TestAccountResetRefusedError,
    )
  })

  test('execute clears comms and founding for allowlisted id', async () => {
    const admin = buildResetMockAdmin(ALLOWED)
    eventsPush(admin, ALLOWED, 'welcome')
    const before = await executeTestAccountCommsReset(admin as never, ALLOWED)
    assert.ok(before.founding_creators >= 1)
    assert.equal(admin.founding.length, 0)
    assert.equal(admin.notifications.length, 0)
    assert.equal(admin.messages.length, 0)
    assert.equal(admin.events.length, 0)
    assert.equal(admin.profileFlags.is_founding_creator, false)
    assert.equal(admin.profileFlags.founding_creator_since, null)
  })

  test('second reset is idempotent (zero rows after first run)', async () => {
    const admin = buildResetMockAdmin(ALLOWED)
    await executeTestAccountCommsReset(admin as never, ALLOWED)
    const second = await previewTestAccountCommsReset(admin as never, ALLOWED)
    assert.equal(second.founding_creators, 0)
    assert.equal(second.founding_creator_events, 0)
    assert.equal(second.notifications, 0)
    assert.equal(second.messages, 0)
  })
})

function eventsPush(admin: ReturnType<typeof buildResetMockAdmin>, profileId: string, key: string) {
  admin.events.push({ profile_id: profileId, event_key: key })
}