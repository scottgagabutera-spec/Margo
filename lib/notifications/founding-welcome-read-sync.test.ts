import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  markMessageNotificationsReadForMessageIds,
  markMessagesReadForMessageIds,
} from './founding-welcome-read-sync.ts'

test('markMessageNotificationsReadForMessageIds updates message and founding rows', async () => {
  const updates: string[] = []
  const supabase = {
    from(table: string) {
      assert.equal(table, 'notifications')
      return {
        update() {
          return {
            eq() {
              return this
            },
            in(field: string) {
              if (field === 'message_id') updates.push('message')
              return this
            },
            filter() {
              updates.push('founding')
              return {
                eq() {
                  return this
                },
                is() {
                  return { error: null }
                },
              }
            },
            is() {
              return { error: null }
            },
          }
        },
      }
    },
  }
  await markMessageNotificationsReadForMessageIds(
    supabase as unknown as import('@supabase/supabase-js').SupabaseClient,
    'u1',
    ['msg-1'],
  )
  assert.ok(updates.includes('message'))
  assert.ok(updates.includes('founding'))
})

test('markMessagesReadForMessageIds is no-op without ids', async () => {
  let called = false
  const supabase = { from() { called = true } }
  await markMessagesReadForMessageIds(
    supabase as unknown as import('@supabase/supabase-js').SupabaseClient,
    'u1',
    [],
  )
  assert.equal(called, false)
})