import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { emailConfirmLandingUrl } from './auth-email-redirect.ts'

test('signup uses email confirm landing redirect', () => {
  const route = fs.readFileSync(path.join(process.cwd(), 'app/api/auth/signup/route.ts'), 'utf8')
  assert.match(route, /emailConfirmLandingUrl/)
})

test('emailConfirmLandingUrl points at confirm page', () => {
  assert.equal(emailConfirmLandingUrl('https://trymargo.com'), 'https://trymargo.com/auth/confirm-email')
})