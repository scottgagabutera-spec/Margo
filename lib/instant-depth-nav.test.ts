import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { isAccountDepthNavHref } from './hub-deep-nav.ts'
import { resolvePrimaryTabPaint } from './primary-tab-paint.ts'

test('account depth hrefs are studio settings and edit profile', () => {
  assert.equal(isAccountDepthNavHref('/studio'), true)
  assert.equal(isAccountDepthNavHref('/settings'), true)
  assert.equal(isAccountDepthNavHref('/profile/edit'), true)
  assert.equal(isAccountDepthNavHref('/profile/edit#signature'), true)
  assert.equal(isAccountDepthNavHref('/feed'), false)
})

test('you tab to settings suppresses keepalive and shows deep skeleton', () => {
  const mid = resolvePrimaryTabPaint({
    pathname: '/you',
    ownProfileHref: '/profile/me',
    paintedTab: null,
    deepNavHref: '/settings',
    hubRestorePending: false,
  })
  assert.equal(mid.showKeepalivePanes, false)
  assert.equal(mid.showDeepNavSkeleton, true)
  assert.equal(mid.visibleSurface, '/settings')
})

test('route loading.tsx files use layout skeletons', () => {
  const paths = [
    ['app/studio/loading.tsx', 'StudioPageSkeleton'],
    ['app/settings/loading.tsx', 'SettingsPageSkeleton'],
    ['app/profile/edit/loading.tsx', 'EditProfilePageSkeleton'],
  ] as const
  for (const [file, skel] of paths) {
    const src = fs.readFileSync(file, 'utf8')
    assert.match(src, new RegExp(skel))
    assert.doesNotMatch(src, /Loading your|Loading…/)
  }
})

test('account depth nav bridge wires hub deep nav + leave primary', () => {
  const bridge = fs.readFileSync('components/account-depth-nav-bridge.tsx', 'utf8')
  assert.match(bridge, /dispatchHubDeepNav/)
  assert.match(bridge, /leavePrimaryTabSurface/)
  assert.match(bridge, /isAccountDepthNavHref/)
})