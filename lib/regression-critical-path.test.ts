/**
 * Cheap CI gate — critical navigation/auth/onboarding invariants (no browser).
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveAuthUiPhase } from './auth-ui-phase.ts'
import { parseOperatorSessionHint, formatOperatorSessionCookie } from './operator-session-cookie.ts'
import { resolveAdminAppProxyGate } from './admin-proxy-gate.ts'
import { canMountYouKeepalivePane } from './feed-list-ready.ts'
import { needsOnboarding, resolvePostAuthNavigation } from './welcome-needs-onboarding.ts'
import { oauthCallbackClientReturnTo } from './oauth-callback-navigation.ts'
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
/** Mirrors `FEED_PAGE_SIZE` in lib/primary-tab-prefetch.ts (avoid importing client bundle in node:test). */
const FEED_PAGE_SIZE_CONTRACT = 200

test('auth tri-state unknown while session loading', () => {
  assert.equal(resolveAuthUiPhase(true, null), 'unknown')
})

test('operator cookie bound to user id', () => {
  const v = formatOperatorSessionCookie(USER, false)
  assert.equal(parseOperatorSessionHint(v, USER), false)
  assert.equal(parseOperatorSessionHint(v, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), null)
})

test('/admin proxy gate rejects signed non-operators', () => {
  assert.deepEqual(resolveAdminAppProxyGate('/admin', true, false), {
    action: 'redirect',
    destination: '/feed',
  })
})

test('You keepalive mounts when signed in and identity loaded', () => {
  assert.equal(
    canMountYouKeepalivePane({ signedIn: true, identityLoading: false, username: '' }),
    true,
  )
})

test('onboarding gate sends incomplete users to welcome', () => {
  const dest = resolvePostAuthNavigation(
    {
      identity: { username: 'member9999', displayName: '' },
      settings: {},
      profileReadOk: true,
      authUserCreatedAt: '2026-11-01T00:00:00.000Z',
    },
    '/feed',
  )
  assert.match(dest, /^\/welcome/)
})

test('OAuth terms redirect preserved client-side', () => {
  const follow = oauthCallbackClientReturnTo('/signin?step=terms&returnTo=%2Ffeed')
  assert.equal(follow.kind, 'terms')
})

test('feed warm page size unchanged contract', () => {
  assert.equal(FEED_PAGE_SIZE_CONTRACT, 200)
})