import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { deliverFoundingCreatorEvent } from './notify.ts'

type Row = Record<string, unknown>

function mockAdmin(options: {
  eventInsertError?: { code: string; message: string } | null
  notificationInsertError?: { message: string } | null
  existingNotificationId?: string | null
}) {
  const events: Row[] = []
  const notifications: Row[] = []

  const admin = {
    from(table: string) {
      if (table === 'founding_creator_events') {
        return {
          insert: async (row: Row) => {
            if (options.eventInsertError) {
              return { error: options.eventInsertError }
            }
            const dup = events.some(
              (e) =>
                e.profile_id === row.profile_id && e.event_key === row.event_key,
            )
            if (dup) return { error: { code: '23505', message: 'duplicate' } }
            events.push({ ...row })
            return { error: null }
          },
        }
      }
      if (table === 'notifications') {
        const query = {
          eq(_field: string, _val: unknown) {
            return query
          },
          filter() {
            return query
          },
          limit() {
            return query
          },
          async maybeSingle() {
            if (options.existingNotificationId) {
              return { data: { id: options.existingNotificationId }, error: null }
            }
            const hit = notifications.find(
              (n) =>
                n.recipient_id === 'profile-1' &&
                n.type === 'founding_creator' &&
                (n.data as Row)?.kind === 'welcome',
            )
            return { data: hit ? { id: 'n1' } : null, error: null }
          },
        }
        return {
          select(_cols: string) {
            return query
          },
          insert: async (row: Row) => {
            if (options.notificationInsertError) {
              return { error: options.notificationInsertError }
            }
            notifications.push({ ...row })
            return { error: null }
          },
        }
      }
      throw new Error(`unexpected table ${table}`)
    },
  }

  return { admin: admin as unknown as import('@supabase/supabase-js').SupabaseClient, events, notifications }
}

describe('deliverFoundingCreatorEvent', () => {
  test('sends when event and notification both succeed', async () => {
    const { admin, events, notifications } = mockAdmin({})
    const result = await deliverFoundingCreatorEvent(
      admin,
      'profile-1',
      'welcome',
      'Welcome',
    )
    assert.equal(result, 'sent')
    assert.equal(events.length, 1)
    assert.equal(notifications.length, 1)
  })

  test('returns pending when notification insert fails after event reserved', async () => {
    const { admin, events, notifications } = mockAdmin({
      notificationInsertError: { message: 'db down' },
    })
    const first = await deliverFoundingCreatorEvent(admin, 'profile-1', 'welcome', 'Welcome')
    assert.equal(first, 'pending')
    assert.equal(events.length, 1)
    assert.equal(notifications.length, 0)

    const { admin: admin2, notifications: notifications2 } = mockAdmin({})
    const retry = await deliverFoundingCreatorEvent(
      admin2,
      'profile-1',
      'welcome',
      'Welcome',
    )
    assert.equal(retry, 'sent')
    assert.equal(notifications2.length, 1)
  })

  test('skips when matching notification already exists', async () => {
    const { admin } = mockAdmin({ existingNotificationId: 'existing' })
    const result = await deliverFoundingCreatorEvent(
      admin,
      'profile-1',
      'welcome',
      'Welcome',
    )
    assert.equal(result, 'skipped')
  })
})