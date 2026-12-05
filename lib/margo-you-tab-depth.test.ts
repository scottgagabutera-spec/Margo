import assert from 'node:assert/strict'
import test from 'node:test'
import { isOwnProfileDepthPath } from './margo-you-tab-depth.ts'
import fs from 'node:fs'

const OWN = '/profile/scott'

test('isOwnProfileDepthPath accepts /you and own profile only', () => {
  assert.equal(isOwnProfileDepthPath('/you', OWN), true)
  assert.equal(isOwnProfileDepthPath('/profile/scott', OWN), true)
  assert.equal(isOwnProfileDepthPath('/profile/SCOTT/', OWN), true)
  assert.equal(isOwnProfileDepthPath('/profile/stranger', OWN), false)
  assert.equal(isOwnProfileDepthPath('/profile/stranger', null), false)
})

test('primaryTabForDepthPath never tags foreign profile as you tab', () => {
  const src = fs.readFileSync('lib/margo-depth-keepalive.ts', 'utf8')
  assert.ok(
    src.includes('isOwnProfileDepthPath(p, ownProfileHref)'),
    'depth keepalive must gate you tab on own profile',
  )
  assert.ok(
    !src.includes("if (p.startsWith('/profile/')) return 'you'"),
    'foreign /profile must not map to you tab',
  )
})

test('navigatePrimaryTab always routes you tab to /you first', () => {
  const shell = fs.readFileSync('components/primary-tab-shell.tsx', 'utf8')
  assert.match(shell, /if \(id === 'you'\) \{\s+pushHref = '\/you'/)
  assert.ok(
    shell.includes('isOwnProfileDepthPath(kept.path, ownProfileHref)'),
    'keepalive restore only for own profile',
  )
})