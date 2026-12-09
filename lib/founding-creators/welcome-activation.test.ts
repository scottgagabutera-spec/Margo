import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'
import {
  deliverFoundingWelcomeActivation,
  markMessageAlertReadForDm,
} from './welcome-activation.ts'

type Row = Record<string, unknown>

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
          eq(_f: string, username: string) {
            this._username = username
            return this
          },
          async maybeSingle() {
            if (this._username === 'trymargo') {
              return { data: { id: 'brand-1', username: 'trymargo' }, error: null }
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
            const hit = messages.find((m) => {
              return api._filters.every(({ f, v }) => (m as Row)[f] === v)
            })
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
          update() {
            return {
              eq() {
                return this
              },
              in() {
                return this
              },
              is() {
                return { error: null }
              },
            }
          },
        }
        return api
      }
      if (table === 'notifications') {
        const query = {
          _recipient: '',
          eq(field: string, val: unknown) {
            if (field === 'recipient_id') query._recipient = val as string
            if (field === 'type') query._type = val
            return query
          },
          filter() {
            return query
          },
          limit() {
            return query
          },
          async maybeSingle() {
            const hit = notifications.find(
              (n) =>
                n.recipient_id === query._recipient
                && n.type === 'founding_creator'
                && (n.data as Row)?.kind === 'welcome',
            )
            return { data: hit ? { id: hit.id, data: hit.data } : null, error: null }
          },
          select() {
            return query
          },
        }
        return {
          ...query,
          insert: async (row: Row) => {
            const id = `n-${notifications.length + 1}`
            const withId = { ...row, id }
            notifications.push(withId)
            if (row.type === 'message') {
              messageAlertRead = false
            }
            return { error: null }
          },
          update(payload: Row) {
            if (payload.data) {
              return {
                eq(field: string, val: unknown) {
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
                    if (state.type === 'message') messageAlertRead = true
                  }
                }
                return { error: null }
              },
            }
            return state
          },
        }
      }
      throw new Error(`unexpected ${table}`)
    },
  }

  return {
    admin: admin as unknown as import('@supabase/supabase-js').SupabaseClient,
    events,
    notifications,
    messages,
    get messageAlertRead() {
      return messageAlertRead
    },
  }
}

describe('deliverFoundingWelcomeActivation', () => {
  test('delivers founding notification and DM with message_id link', async () => {
    const { admin, notifications, messages } = buildMockAdmin()
    const result = await deliverFoundingWelcomeActivation(admin, 'member-1')
    assert.equal(result.message, 'sent')
    assert.equal(result.notification, 'sent')
    assert.equal(messages.length, 1)
    assert.equal(notifications.length, 2)
    const founding = notifications.find((n) => n.type === 'founding_creator')
    assert.ok(founding)
    assert.equal((founding?.data as Row)?.message_id, result.messageId)
  })

  test('retry does not duplicate notification or message', async () => {
    const { admin, notifications, messages } = buildMockAdmin()
    const first = await deliverFoundingWelcomeActivation(admin, 'member-1')
    const second = await deliverFoundingWelcomeActivation(admin, 'member-1')
    assert.equal(first.notification, 'sent')
    assert.equal(second.notification, 'skipped')
    assert.equal(second.message, 'skipped')
    assert.equal(messages.length, 1)
    assert.equal(
      notifications.filter((n) => n.type === 'founding_creator').length,
      1,
    )
  })

  test('marks auto message notification read at delivery', async () => {
    const { admin, notifications } = buildMockAdmin()
    await deliverFoundingWelcomeActivation(admin, 'member-1')
    const msgNotif = notifications.find((n) => n.type === 'message')
    assert.ok(msgNotif?.read_at)
  })
})

describe('markMessageAlertReadForDm', () => {
  test('idempotent read update', async () => {
    const { admin, notifications } = buildMockAdmin()
    notifications.push({
      id: 'n1',
      recipient_id: 'member-1',
      type: 'message',
      message_id: 'msg-1',
      read_at: null,
    })
    await markMessageAlertReadForDm(admin, 'member-1', 'msg-1')
    await markMessageAlertReadForDm(admin, 'member-1', 'msg-1')
    assert.ok(notifications[0].read_at)
  })
})