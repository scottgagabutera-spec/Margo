import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('auth/me probes session before getUser for anonymous fast path', async () => {
  const src = await readFile(new URL('../app/api/auth/me/route.ts', import.meta.url), 'utf8')
  const sessionIdx = src.indexOf('auth.getSession()')
  const userIdx = src.indexOf('auth.getUser()')
  assert.ok(sessionIdx > 0 && userIdx > sessionIdx, 'getSession should run before getUser')
})