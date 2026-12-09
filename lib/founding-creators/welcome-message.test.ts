import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { sendFoundingWelcomeMessage } from './welcome-message.ts'

describe('sendFoundingWelcomeMessage', () => {
  test('returns no_system_sender when brand profile is missing', async () => {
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