import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile surface CSS is imported from ProfileFlowRoot not route layouts only', () => {
  const flow = fs.readFileSync('components/profile-flow-root.tsx', 'utf8')
  assert.match(flow, /profile-surface\.css/, 'ProfileFlowRoot must import profile-surface.css')
  const youLayout = fs.readFileSync('app/you/layout.tsx', 'utf8')
  const profileLayout = fs.readFileSync('app/profile/[username]/layout.tsx', 'utf8')
  assert.equal(
    youLayout.includes('profile-surface.css'),
    false,
    'you route layout must not be the only CSS entry',
  )
  assert.equal(
    profileLayout.includes('profile-surface.css'),
    false,
    'profile route layout must not be the only CSS entry',
  )
})

test('You tab and profile route both mount ProfileFlowRoot', () => {
  const you = fs.readFileSync('components/you-tab-page.tsx', 'utf8')
  const layout = fs.readFileSync('app/profile/[username]/layout.tsx', 'utf8')
  assert.match(you, /<ProfileFlowRoot>/)
  assert.match(layout, /<ProfileFlowRoot>/)
})