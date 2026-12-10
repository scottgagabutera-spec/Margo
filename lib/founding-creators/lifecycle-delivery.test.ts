import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'
import {
  deliverFoundingFirstActivation,
  deliverFoundingProgramEnded,
  deliverFoundingReactivation,
} from './lifecycle-delivery.ts'
import { foundingCycleEventKey } from './lifecycle-event-keys.ts'

type Row = Record<string, unknown>

const BRAND_ID = '063d94b6-9460-43b3-9c4a-91fa8fe9f635'

function buildMockAdmin() {
  const events: Row[] = []
  const notifications: Row[] = []
  const messages: Row[] = []
  let messageAlertRead = false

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
          _filters: [] as Row[],
          select() {
            return api
          },
          eq(f: string, v: unknown) {
            api._filters.push({ f, v })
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
              api._filters.every(({ f, v }) => (m as Row)[f] === v),
            )
            return { data: hit ? { id: hit.id } : null, error: null }
          },
          insert(row: Row) {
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
            const id = `n-${notifications.length + 1}`
            notifications.push({ ...row, id })
            if (row.type === 'message') messageAlertRead = false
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
                  for (const n of notifications) {
                    if (
                      n.type === state.type
                      && n.recipient_id === state.recipient_id
                      && (!state.message_id || n.message_id === state.message_id)
                      && !n.read_at
                    ) {
                      n.read_at = payload.read_at
                      if (state.type === 'message') messageAlertRead = true
                    }
                  }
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
  }

  return {
    admin: admin as unknown as import('@supabase/supabase-js').SupabaseClient,
    events,
    notifications,
    messages,
  }
}

describe('founding lifecycle delivery', () => {
  test('first activation creates one welcome notification and one DM', async () => {
    const { admin, notifications, messages } = buildMockAdmin()
    const result = await deliverFoundingFirstActivation(admin, 'member-1')
    assert.equal(result.notification, 'sent')
    assert.equal(result.message, 'sent')
    assert.equal(messages.length, 1)
    assert.equal(messages[0]!.body, FOUNDING_CREATOR_MESSAGES.welcome)
    assert.equal(
      notifications.filter((n) => n.type === 'founding_creator').length,
      1,
    )
  })

  test('ending membership creates end notification and DM', async () => {
    const { admin, notifications, messages } = buildMockAdmin()
    const endedAt = '2026-12-10T12:00:00.000Z'
    const result = await deliverFoundingProgramEnded(admin, 'member-1', endedAt)
    assert.equal(result.eventKey, foundingCycleEventKey('program_ended', endedAt))
    assert.equal(result.notification, 'sent')
    assert.equal(result.message, 'sent')
    assert.equal(messages[0]!.body, FOUNDING_CREATOR_MESSAGES.program_ended)
    assert.equal(notifications.length, 2)
  })

  test('reactivation creates new notification and DM without duplicating welcome', async () => {
    const { admin, notifications, messages, events } = buildMockAdmin()
    await deliverFoundingFirstActivation(admin, 'member-1')
    const joinedAt = '2026-12-11T08:00:00.000Z'
    const re = await deliverFoundingReactivation(admin, 'member-1', joinedAt)
    assert.equal(re.notification, 'sent')
    assert.equal(re.message, 'sent')
    assert.equal(messages.length, 2)
    assert.equal(messages[1]!.body, FOUNDING_CREATOR_MESSAGES.reactivated)
    assert.equal(
      notifications.filter((n) => n.type === 'founding_creator').length,
      2,
    )
    assert.equal(events.filter((e) => e.event_key === 'welcome').length, 1)
    assert.ok(events.some((e) => String(e.event_key).startsWith('reactivated_')))
  })

  test('retrying the same cycle does not duplicate delivery', async () => {
    const { admin, notifications, messages } = buildMockAdmin()
    const joinedAt = '2026-12-11T08:00:00.000Z'
    const first = await deliverFoundingReactivation(admin, 'member-1', joinedAt)
    const second = await deliverFoundingReactivation(admin, 'member-1', joinedAt)
    assert.equal(first.notification, 'sent')
    assert.equal(second.notification, 'skipped')
    assert.equal(second.message, 'skipped')
    assert.equal(messages.length, 1)
    assert.equal(
      notifications.filter((n) => n.type === 'founding_creator').length,
      1,
    )
  })
})