import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  executeTestAccountCommsReset,
  previewTestAccountCommsReset,
  TestAccountResetRefusedError,
  TestAccountResetStepError,
} from './test-account-reset.ts'
import { TEST_ACCOUNT_RESET_ALLOWLIST_PROFILE_IDS } from './test-account-reset-allowlist.ts'
import { deliverFoundingWelcomeActivation } from '../founding-creators/welcome-activation.ts'
import { FOUNDING_CREATOR_MESSAGES } from '../founding-creators/messages.ts'

const ALLOWED = TEST_ACCOUNT_RESET_ALLOWLIST_PROFILE_IDS[0]!
const BLOCKED = '00000000-0000-0000-0000-000000000099'
const BRAND_ID = '063d94b6-9460-43b3-9c4a-91fa8fe9f635'
const OTHER_EDGE = { follower_id: 'other-a', followee_id: 'other-b', status: 'accepted' }

function buildResetMockAdmin(profileId: string, opts?: { failNotificationsOnce?: boolean }) {
  const events: Record<string, unknown>[] = []
  const founding: Record<string, unknown>[] = [{ profile_id: profileId, status: 'active' }]
  const notifications: Record<string, unknown>[] = [
    { id: 'n1', recipient_id: profileId, type: 'founding_creator', data: { kind: 'welcome' } },
    { id: 'n2', recipient_id: profileId, type: 'message' },
  ]
  const messages: Record<string, unknown>[] = [
    { id: 'm1', sender_id: BRAND_ID, recipient_id: profileId, body: FOUNDING_CREATOR_MESSAGES.welcome },
  ]
  const follows: Record<string, string>[] = [
    { follower_id: profileId, followee_id: BRAND_ID, status: 'accepted' },
    { ...OTHER_EDGE },
  ]
  let profileFlags = { is_founding_creator: true, founding_creator_since: '2026-01-01' }
  let notificationDeleteAttempts = 0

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
                for (let i = events.length - 1; i >= 0; i--) {
                  if (events[i]!.profile_id === pid) events.splice(i, 1)
                }
                return Promise.resolve({ error: null })
              },
            }
          },
          insert(row: Record<string, unknown>) {
            const dup = events.some(
              (e) => e.profile_id === row.profile_id && e.event_key === row.event_key,
            )
            if (dup) return Promise.resolve({ error: { code: '23505', message: 'dup' } })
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
      if (table === 'follows') {
        return {
          select(_cols: string, opts?: { count?: string; head?: boolean }) {
            return {
              or(_q: string) {
                const touching = follows.filter(
                  (f) => f.follower_id === profileId || f.followee_id === profileId,
                )
                if (opts?.head) {
                  return Promise.resolve({ count: touching.length, error: null })
                }
                return Promise.resolve({ data: touching, error: null })
              },
            }
          },
          delete() {
            return {
              or(_q: string) {
                for (let i = follows.length - 1; i >= 0; i--) {
                  const f = follows[i]!
                  if (f.follower_id === profileId || f.followee_id === profileId) {
                    follows.splice(i, 1)
                  }
                }
                return Promise.resolve({ error: null })
              },
            }
          },
        }
      }
      if (table === 'notifications') {
        const filterQuery = {
          _recipient: '',
          _type: '',
          _kind: '',
          eq(field: string, val: unknown) {
            if (field === 'recipient_id') filterQuery._recipient = val as string
            if (field === 'type') filterQuery._type = val as string
            return filterQuery
          },
          filter(_col: string, _op: string, val: string) {
            filterQuery._kind = val
            return filterQuery
          },
          limit() {
            return filterQuery
          },
          async maybeSingle() {
            const hit = notifications.find((n) => {
              const data = n.data as Record<string, unknown> | undefined
              return (
                n.recipient_id === filterQuery._recipient
                && n.type === filterQuery._type
                && (!filterQuery._kind || data?.kind === filterQuery._kind)
              )
            })
            return { data: hit ? { id: hit.id, data: hit.data } : null, error: null }
          },
          select() {
            return filterQuery
          },
        }
        return {
          select(_cols: string, opts?: { count?: string; head?: boolean }) {
            if (opts?.head) {
              return {
                or(_q: string) {
                  const n = notifications.filter(
                    (row) =>
                      row.recipient_id === profileId || row.actor_id === profileId,
                  ).length
                  return Promise.resolve({ count: n, error: null })
                },
              }
            }
            return filterQuery
          },
          insert: async (row: Record<string, unknown>) => {
            const id = `n-${notifications.length + 1}`
            notifications.push({ ...row, id })
            return { error: null }
          },
          update(payload: Record<string, unknown>) {
            if (payload.data) {
              return {
                eq(_field: string, val: unknown) {
                  for (const n of notifications) {
                    if (n.id === val) n.data = payload.data
                  }
                  return { error: null }
                },
              }
            }
            const state = {
              recipient_id: '',
              type: '',
              message_id: '',
              eq(field: string, val: unknown) {
                if (field === 'recipient_id') state.recipient_id = val as string
                if (field === 'type') state.type = val as string
                if (field === 'message_id') state.message_id = val as string
                return state
              },
              is() {
                for (const n of notifications) {
                  if (
                    n.type === state.type
                    && n.recipient_id === state.recipient_id
                    && (!state.message_id || n.message_id === state.message_id)
                    && !n.read_at
                  ) {
                    n.read_at = payload.read_at
                  }
                }
                return { error: null }
              },
            }
            return state
          },
          delete() {
            return {
              or(_q: string) {
                notificationDeleteAttempts += 1
                if (opts?.failNotificationsOnce && notificationDeleteAttempts === 1) {
                  return Promise.resolve({ error: { message: 'simulated notifications failure' } })
                }
                for (let i = notifications.length - 1; i >= 0; i--) {
                  const n = notifications[i]!
                  if (n.recipient_id === profileId || n.actor_id === profileId) {
                    notifications.splice(i, 1)
                  }
                }
                return Promise.resolve({ error: null })
              },
            }
          },
        }
      }
      if (table === 'messages') {
        const msgApi = {
          _filters: [] as { f: string; v: unknown }[],
          select(_cols?: string, opts?: { head?: boolean; count?: string }) {
            if (opts?.head) {
              return {
                or(_q: string) {
                  const n = messages.filter(
                    (m) => m.sender_id === profileId || m.recipient_id === profileId,
                  ).length
                  return Promise.resolve({ count: n, error: null })
                },
              }
            }
            return msgApi
          },
          eq(f: string, v: unknown) {
            msgApi._filters.push({ f, v })
            return msgApi
          },
          order() {
            return msgApi
          },
          limit() {
            return msgApi
          },
          async maybeSingle() {
            const hit = messages.find((m) =>
              msgApi._filters.every(({ f, v }) => (m as Record<string, unknown>)[f] === v),
            )
            return { data: hit ? { id: hit.id } : null, error: null }
          },
          insert(row: Record<string, unknown>) {
            const id = `msg-${messages.length + 1}`
            messages.push({ ...row, id })
            notifications.push({
              id: `n-msg-${id}`,
              recipient_id: row.recipient_id,
              type: 'message',
              message_id: id,
              read_at: null,
            })
            return {
              select() {
                return {
                  async maybeSingle() {
                    return { data: { id }, error: null }
                  },
                }
              },
            }
          },
          delete() {
            return {
              or(_q: string) {
                for (let i = messages.length - 1; i >= 0; i--) {
                  const m = messages[i]!
                  if (m.sender_id === profileId || m.recipient_id === profileId) {
                    messages.splice(i, 1)
                  }
                }
                return Promise.resolve({ error: null })
              },
            }
          },
        }
        return msgApi
      }
      if (table === 'profiles') {
        return {
          select() {
            return this
          },
          eq(_f: string, val: string) {
            this._lookup = val
            return this
          },
          async maybeSingle() {
            if (this._lookup === 'trymargo' || this._lookup === BRAND_ID) {
              return { data: { id: BRAND_ID, username: 'trymargo' }, error: null }
            }
            return { data: null, error: null }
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
    follows,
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

  test('dry run lists follow edges with composite edge_id and endpoints', async () => {
    const admin = buildResetMockAdmin(ALLOWED)
    const preview = await previewTestAccountCommsReset(admin as never, ALLOWED)
    assert.equal(preview.follow_edges, 1)
    assert.equal(preview.follow_edges_detail.length, 1)
    const edge = preview.follow_edges_detail[0]!
    assert.equal(edge.follower_id, ALLOWED)
    assert.equal(edge.followee_id, BRAND_ID)
    assert.equal(edge.edge_id, `${ALLOWED}:${BRAND_ID}`)
  })

  test('execute clears comms and founding for allowlisted id', async () => {
    const admin = buildResetMockAdmin(ALLOWED)
    admin.events.push({ profile_id: ALLOWED, event_key: 'welcome' })
    const before = await executeTestAccountCommsReset(admin as never, ALLOWED)
    assert.ok(before.founding_creators >= 1)
    assert.equal(admin.founding.length, 0)
    assert.equal(admin.notifications.length, 0)
    assert.equal(admin.messages.length, 0)
    assert.equal(admin.events.length, 0)
    assert.equal(admin.profileFlags.is_founding_creator, false)
    assert.equal(admin.profileFlags.founding_creator_since, null)
  })

  test('execute deletes only follow edges touching allowlisted account', async () => {
    const admin = buildResetMockAdmin(ALLOWED)
    await executeTestAccountCommsReset(admin as never, ALLOWED)
    assert.equal(admin.follows.length, 1)
    assert.equal(admin.follows[0]!.follower_id, OTHER_EDGE.follower_id)
    assert.equal(admin.follows[0]!.followee_id, OTHER_EDGE.followee_id)
  })

  test('failed reset can be re-run to completion', async () => {
    const admin = buildResetMockAdmin(ALLOWED, { failNotificationsOnce: true })
    await assert.rejects(
      () => executeTestAccountCommsReset(admin as never, ALLOWED),
      (err: unknown) => {
        assert.ok(err instanceof TestAccountResetStepError)
        assert.equal(err.step, 'notifications')
        return true
      },
    )
    assert.equal(admin.messages.length, 0)
    assert.ok(admin.notifications.length > 0)
    await executeTestAccountCommsReset(admin as never, ALLOWED)
    assert.equal(admin.notifications.length, 0)
    assert.equal(admin.founding.length, 0)
  })

  test('second reset is idempotent (zero rows after first run)', async () => {
    const admin = buildResetMockAdmin(ALLOWED)
    await executeTestAccountCommsReset(admin as never, ALLOWED)
    const second = await previewTestAccountCommsReset(admin as never, ALLOWED)
    assert.equal(second.founding_creators, 0)
    assert.equal(second.founding_creator_events, 0)
    assert.equal(second.notifications, 0)
    assert.equal(second.messages, 0)
    assert.equal(second.follow_edges, 0)
  })

  test('reset activate reset activate yields one current welcome notif and dm', async () => {
    const admin = buildResetMockAdmin(ALLOWED)
    admin.events.push({ profile_id: ALLOWED, event_key: 'welcome' })
    admin.events.push({ profile_id: ALLOWED, event_key: 'milestone_stale' })

    await executeTestAccountCommsReset(admin as never, ALLOWED)
    await deliverFoundingWelcomeActivation(admin as never, ALLOWED)

    await executeTestAccountCommsReset(admin as never, ALLOWED)
    await deliverFoundingWelcomeActivation(admin as never, ALLOWED)

    const welcomeEvents = admin.events.filter((e) => e.event_key === 'welcome')
    assert.equal(welcomeEvents.length, 1)
    assert.equal(
      admin.events.filter((e) => e.event_key === 'milestone_stale').length,
      0,
    )

    const foundingWelcomeNotifs = admin.notifications.filter((n) => {
      const data = n.data as Record<string, unknown> | undefined
      return n.type === 'founding_creator' && data?.kind === 'welcome'
    })
    assert.equal(foundingWelcomeNotifs.length, 1)

    const welcomeDms = admin.messages.filter(
      (m) => m.body === FOUNDING_CREATOR_MESSAGES.welcome && m.recipient_id === ALLOWED,
    )
    assert.equal(welcomeDms.length, 1)
  })
})