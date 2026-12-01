import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { checkEmailBody } from './auth-email-confirm-copy.ts'

const dashPattern = /[\u2013\u2014]/

test('check email body has no link to sign in', () => {
  const body = checkEmailBody('you@example.com')
  assert.match(body, /Tap it to finish/)
  assert.doesNotMatch(body, /sign in/i)
})

test('confirm copy file has no em or en dashes', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'lib/auth-email-confirm-copy.ts'), 'utf8')
  const strings = src.match(/'[^']+'/g) ?? []
  for (const line of strings) {
    assert.doesNotMatch(line, dashPattern, line)
  }
})