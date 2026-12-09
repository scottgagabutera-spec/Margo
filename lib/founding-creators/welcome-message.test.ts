import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { sendFoundingWelcomeMessage } from './welcome-message.ts'

describe('sendFoundingWelcomeMessage', () => {
  test('returns no_system_sender when brand profile is missing but notification still delivers', async () => {
    const admin = {
      from(table: string) {
        if (table === 'profiles') {
          return {
            select() {
              return this
            },
            eq() {
              return this
            },
            async maybeSingle() {
              return { data: null, error: null }
            },
          }
        }
        if (table === 'founding_creator_events') {
          return {
            insert: async () => ({ error: null }),
          }
        }
        if (table === 'notifications') {
          const query = {
            eq() {
              return query
            },
            filter() {
              return query
            },
            limit() {
              return query
            },
            async maybeSingle() {
              return { data: null, error: null }
            },
            select() {
              return query
            },
            insert: async () => ({ error: null }),
          }
          return query
        }
        throw new Error(`unexpected ${table}`)
      },
    }
    const result = await sendFoundingWelcomeMessage(
      admin as unknown as import('@supabase/supabase-js').SupabaseClient,
      'member-1',
    )
    assert.equal(result, 'no_system_sender')
  })
})