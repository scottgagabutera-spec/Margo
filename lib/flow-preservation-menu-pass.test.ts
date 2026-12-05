import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

/** One guard per critical flow: ensure core entry points still exist on this branch. */
const flows: Array<[string, string, RegExp]> = [
  ['sign-in', 'components/supabase-auth-provider.tsx', /requireAuth|signIn/],
  ['sign-up', 'app/welcome/page.tsx', /welcome/i],
  ['you-tab-cache', 'lib/primary-tab-you-cache.test.ts', /You|cache/i],
  ['feed', 'app/feed/page.tsx', /export default/],
  ['compose', 'app/compose/page.tsx', /export default/],
  ['messaging-badge', 'hooks/useUnreadMessagesCount.ts', /badgeUnreadCount|MessagingProvider/],
  ['notifications', 'app/notifications/page.tsx', /export default/],
  ['song-page', 'app/song/[id]/page.tsx', /export default/],
  ['follow', 'hooks/useIdentity.tsx', /follow/i],
  ['edit-profile-save', 'app/profile/edit/page.tsx', /save|submit/i],
]

for (const [name, file, pattern] of flows) {
  test(`flow preserved: ${name}`, () => {
    const src = fs.readFileSync(file, 'utf8')
    assert.match(src, pattern)
  })
}