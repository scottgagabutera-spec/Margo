import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('visitor profile author posts query excludes private lyrics', () => {
  const src = fs.readFileSync('lib/primary-tab-prefetch.ts', 'utf8')
  const fn = src.slice(src.indexOf('fetchProfileAuthorPostsWithLimit'))
  assert.match(fn, /\.not\('status',\s*'in',\s*'\("hidden","private","sent"\)'\)/)
})