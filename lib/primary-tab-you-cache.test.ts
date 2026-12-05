import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('PrimaryTabShell refreshes you pane when youPane identity changes', () => {
  const shell = fs.readFileSync('components/primary-tab-shell.tsx', 'utf8')
  assert.ok(shell.includes('youPaneCacheKey'), 'shell accepts youPaneCacheKey')
  assert.match(
    shell,
    /cacheRef\.current\.get\('you'\) !== youPane/,
    'you cache updates when pane node changes',
  )
  assert.match(
    shell,
    /youPaneCacheKeyRef\.current !== key[\s\S]*cacheRef\.current\.delete\('you'\)/,
    'you cache clears when cache key changes',
  )
})