import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'
import {
  deliverFoundingFirstActivation,
  deliverFoundingProgramEnded,
  deliverFoundingReactivation,
  deliverActiveCycleRedelivery,
  isFoundingDeliveryOk,
} from './lifecycle-delivery.ts'
import { foundingCycleEventKey } from './lifecycle-event-keys.ts'
import { formatFoundingAdminDeliveryMessage } from './admin-delivery-response.ts'

type Row = Record<string, unknown>

const BRAND_ID = '063d94b6-9460-43b3-9c4a-91fa8fe9f635'

function buildMockAdmin(opts?: { failFoundingNotificationInsert?: boolean }) {
  const events: Row[] = []
  const notifications: Row[] = []
  const messages: Row[] = []
  let foundingNotifInsertFails = opts?.failFoundingNotificationInsert ?? false

  const admin = {
    from(table: string) {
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
            if (this._lookup === BRAND_ID || this._lookup === 'trymargo') {
              return { data: { id: BRAND_ID, username: 'trymargo' }, error: null }
            }
            return { data: null, error: null }
          },
        }
      }
      if (table === 'founding_creator_events') {
        return {
          select(_cols?: string) {
            const state = {
              profileId: '',
              eventKey: '',
              likePrefix: '',
            }
            return {
              eq(field: string, val: unknown) {
                if (field === 'profile_id') state.profileId = val as string
                if (field === 'event_key') state.eventKey = val as string
                return this
              },
              like(field: string, pattern: string) {
                if (field === 'event_key') state.likePrefix = pattern.replace(/%/g, '')
                return this
              },
              limit() {
                return this
              },
              async maybeSingle() {
                if (state.likePrefix) {
                  const hit = events.find(
                    (e) =>
                      e.profile_id === state.profileId
                      && String(e.event_key).startsWith(state.likePrefix),
                  )
                  return { data: hit ? { event_key: hit.event_key } : null, error: null }
                }
                const hit = events.find(
                  (e) =>
                    e.profile_id === state.profileId
                    && (!state.eventKey || e.event_key === state.eventKey),
                )
                return { data: hit ? { event_key: hit.event_key } : null, error: null }
              },
            }
          },
          insert: async (row: Row) => {
            const dup = events.some(
              (e) => e.profile_id === row.profile_id && e.event_key === row.event_key,
            )
            if (dup) return { error: { code: '23505', message: 'dup' } }
            events.push(row)
            return { error: null }
          },
        }
      }
      if (table === 'messages') {
        const api = {
          _filters: [] as { f: string; v: unknown; op?: string }[],
          select(_cols?: string) {
            return api
          },
          eq(f: string, v: unknown) {
            api._filters.push({ f, v })
            return api
          },
          gte(f: string, v: unknown) {
            api._filters.push({ f, v, op: 'gte' })
            return api
          },
          order() {
            return api
          },
          limit() {
            return api
          },
          async maybeSingle() {
            const hit = messages.find((m) =>
              api._filters.every(({ f, v, op }) => {
                if (op === 'gte') {
                  return (
                    new Date(m.created_at as string).getTime()
                    >= new Date(v as string).getTime()
                  )
                }
                return (m as Row)[f] === v
              }),
            )
            return { data: hit ? { id: hit.id } : null, error: null }
          },
          insert(row: Row) {
            const id = `msg-${messages.length + 1}`
            const created_at = (row.created_at as string) || new Date().toISOString()
            messages.push({ ...row, id, created_at })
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
        }
        return api
      }
      if (table === 'notifications') {
        const query = {
          _recipient: '',
          _type: '',
          _kind: '',
          eq(field: string, val: unknown) {
            if (field === 'recipient_id') query._recipient = val as string
            if (field === 'type') query._type = val as string
            if (field === 'id') query._id = val as string
            return query
          },
          filter(_col: string, _op: string, val: string) {
            query._kind = val
            return query
          },
          limit() {
            return query
          },
          async maybeSingle() {
            const hit = notifications.find((n) => {
              const data = n.data as Row | undefined
              if (query._id) return n.id === query._id
              return (
                n.recipient_id === query._recipient
                && n.type === query._type
                && (!query._kind || data?.kind === query._kind)
              )
            })
            return { data: hit ? { id: hit.id, data: hit.data } : null, error: null }
          },
          select() {
            return query
          },
          insert: async (row: Row) => {
            if (row.type === 'founding_creator' && foundingNotifInsertFails) {
              foundingNotifInsertFails = false
              return { error: { message: 'simulated notification failure' } }
            }
            const id = `n-${notifications.length + 1}`
            notifications.push({ ...row, id })
            return { error: null }
          },
          update(payload: Row) {
            if (payload.read_at) {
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
                  return { error: null }
                },
              }
              return state
            }
            return {
              eq(_field: string, val: unknown) {
                for (const n of notifications) {
                  if (n.id === val) n.data = payload.data
                }
                return { error: null }
              },
            }
          },
        }
        return query
      }
      throw new Error(`unexpected ${table}`)
    },
    events,
    notifications,
    messages,
  }
  return {
    admin: admin as unknown as import('@supabase/supabase-js').SupabaseClient,
    events,
    notifications,
    messages,
  }
}

describe('founding lifecycle delivery', () => {
  test('welcome retry resolves legacy DM via notification message_id before body match', async () => {
    const legacyBody =
      'Welcome to Founding Creators — share a lyric each week and help shape Margo. We are glad you are here.'
    const joinedAt = '2026-12-10T12:00:00.000Z'
    const { admin, messages, notifications, events } = buildMockAdmin()
    events.push({ profile_id: 'member-1', event_key: 'welcome' })
    messages.push({
      id: 'welcome-legacy',
      sender_id: BRAND_ID,
      recipient_id: 'member-1',
      body: legacyBody,
      created_at: joinedAt,
    })
    notifications.push({
      id: 'fc-welcome',
      recipient_id: 'member-1',
      type: 'founding_creator',
      data: { kind: 'welcome', body: legacyBody, message_id: 'welcome-legacy' },
    })
    const result = await deliverFoundingFirstActivation(admin, 'member-1', joinedAt)
    assert.equal(result.messageId, 'welcome-legacy')
    assert.equal(result.message, 'skipped')
    assert.equal(messages.length, 1)
    assert.equal(messages[0].body, legacyBody)
    assert.notEqual(messages[0].body, FOUNDING_CREATOR_MESSAGES.welcome)
  })

  test('end key is program_ended_<joined_at> and stable on retry', async () => {
    const { admin, messages } = buildMockAdmin()
    const joinedAt = '2026-12-10T12:00:00.000Z'
    const expectedKey = foundingCycleEventKey('program_ended', joinedAt)
    const first = await deliverFoundingProgramEnded(admin, 'member-1', joinedAt)
    const second = await deliverFoundingProgramEnded(admin, 'member-1', joinedAt)
    assert.equal(first.eventKey, expectedKey)
    assert.equal(second.eventKey, expectedKey)
    assert.equal(first.messageId, second.messageId)
    assert.equal(messages.filter((m) => m.body === FOUNDING_CREATOR_MESSAGES.program_ended).length, 1)
  })

  test('next end cycle after reactivate uses a different message_id', async () => {
    const { admin, messages } = buildMockAdmin()
    const joinedA = '2026-12-01T08:00:00.000Z'
    const joinedB = '2026-12-15T08:00:00.000Z'
    messages.push({
      id: 'old-end',
      sender_id: BRAND_ID,
      recipient_id: 'member-1',
      body: FOUNDING_CREATOR_MESSAGES.program_ended,
      created_at: '2026-12-02T00:00:00.000Z',
    })
    const endB = await deliverFoundingProgramEnded(admin, 'member-1', joinedB)
    assert.notEqual(endB.messageId, 'old-end')
    assert.equal(
      messages.filter((m) => m.body === FOUNDING_CREATOR_MESSAGES.program_ended).length,
      2,
    )
  })

  test('DM succeeds and notification fails: retry adds notification without second DM', async () => {
    const { admin, notifications, messages } = buildMockAdmin({
      failFoundingNotificationInsert: true,
    })
    const joinedAt = '2020-01-01T08:00:00.000Z'
    const first = await deliverFoundingReactivation(admin, 'member-1', joinedAt)
    assert.equal(first.message, 'sent')
    assert.equal(first.notification, 'pending')
    assert.equal(isFoundingDeliveryOk(first), false)
    assert.equal(messages.length, 1)
    assert.equal(notifications.filter((n) => n.type === 'founding_creator').length, 0)

    const second = await deliverFoundingReactivation(admin, 'member-1', joinedAt)
    assert.equal(second.message, 'skipped')
    assert.equal(second.messageId, first.messageId)
    assert.equal(second.notification, 'sent')
    assert.equal(isFoundingDeliveryOk(second), true)
    assert.equal(messages.length, 1)
    assert.equal(notifications.filter((n) => n.type === 'founding_creator').length, 1)
  })

  test('pending is not treated as success', () => {
    const result = {
      notification: 'pending' as const,
      message: 'sent' as const,
      messageId: 'm1',
      eventKey: 'reactivated_x',
    }
    assert.equal(isFoundingDeliveryOk(result), false)
    const formatted = formatFoundingAdminDeliveryMessage('reactivation', result)
    assert.equal(formatted.complete, false)
    assert.match(formatted.message, /incomplete/i)
  })

  test('one channel skipped while other pending reports incomplete', () => {
    const result = {
      notification: 'pending' as const,
      message: 'skipped' as const,
      messageId: 'm1',
      eventKey: 'x',
    }
    assert.equal(isFoundingDeliveryOk(result), false)
    const formatted = formatFoundingAdminDeliveryMessage('ended', result)
    assert.equal(formatted.complete, false)
    assert.match(formatted.message, /Notification: pending/)
    assert.match(formatted.message, /DM: skipped/)
  })

  test('active redelivery after a prior end uses reactivation not welcome', async () => {
    const { admin, events } = buildMockAdmin()
    const oldJoined = '2020-06-01T08:00:00.000Z'
    const newJoined = '2020-08-01T08:00:00.000Z'
    events.push({
      profile_id: 'member-1',
      event_key: foundingCycleEventKey('program_ended', oldJoined),
    })
    const redeliver = await deliverActiveCycleRedelivery(admin, 'member-1', newJoined)
    assert.equal(redeliver.lifecycle, 'reactivation')
    assert.equal(redeliver.result.eventKey, foundingCycleEventKey('reactivated', newJoined))
    assert.equal(redeliver.result.message, 'sent')
  })

  test('clock skew: DM just before joined_at is still found on retry (no duplicate)', async () => {
    const { admin, messages } = buildMockAdmin()
    const joinedAt = '2026-06-01T12:00:00.000Z'
    const skewedCreatedAt = '2026-06-01T11:59:58.500Z'
    messages.push({
      id: 'msg-skew',
      sender_id: BRAND_ID,
      recipient_id: 'member-1',
      body: FOUNDING_CREATOR_MESSAGES.reactivated,
      created_at: skewedCreatedAt,
    })
    const second = await deliverFoundingReactivation(admin, 'member-1', joinedAt)
    assert.equal(second.message, 'skipped')
    assert.equal(second.messageId, 'msg-skew')
    assert.equal(
      messages.filter((m) => m.body === FOUNDING_CREATOR_MESSAGES.reactivated).length,
      1,
    )
  })

  test('reactivated key stays distinct from welcome and program_ended', async () => {
    const { admin } = buildMockAdmin()
    const joinedAt = '2026-12-11T08:00:00.000Z'
    const welcome = await deliverFoundingFirstActivation(admin, 'member-1', joinedAt)
    const re = await deliverFoundingReactivation(admin, 'member-1', joinedAt)
    const endKey = foundingCycleEventKey('program_ended', joinedAt)
    assert.equal(welcome.eventKey, 'welcome')
    assert.equal(re.eventKey, foundingCycleEventKey('reactivated', joinedAt))
    assert.notEqual(re.eventKey, welcome.eventKey)
    assert.notEqual(re.eventKey, endKey)
  })
})