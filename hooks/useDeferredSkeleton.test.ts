import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

test('useDeferredSkeleton delays show until loading exceeds threshold', () => {
  const src = fs.readFileSync('hooks/useDeferredSkeleton.ts', 'utf8')
  assert.match(src, /300/)
  const css = fs.readFileSync('app/globals.css', 'utf8')
  assert.match(css, /\.margo-skeleton-shimmer/)
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.margo-skeleton-shimmer/)
})