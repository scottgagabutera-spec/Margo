import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('confirm page hides confirm button on invalid link', () => {
  const page = fs.readFileSync(path.join(process.cwd(), 'app/auth/confirm-email/page.tsx'), 'utf8')
  assert.match(page, /showReady/)
  assert.match(page, /showBadLink/)
  assert.match(page, /Almost there|CONFIRM_EMAIL_TITLE/)
  assert.match(page, /navigating/)
  assert.doesNotMatch(page, /scanner/i)
  assert.doesNotMatch(page, /missing a token/i)
})

test('confirm uses server route and welcome navigation', () => {
  const page = fs.readFileSync(path.join(process.cwd(), 'app/auth/confirm-email/page.tsx'), 'utf8')
  assert.match(page, /\/api\/auth\/confirm-email/)
  assert.match(page, /completeAuthNavigation/)
})

test('confirm success keeps busy state until navigation', () => {
  const page = fs.readFileSync(path.join(process.cwd(), 'app/auth/confirm-email/page.tsx'), 'utf8')
  const confirmFn =
    page.match(/const confirm = useCallback\(async \(\) => \{[\s\S]*?\n  \}, \[pageState/)?.[0] ?? ''
  assert.match(confirmFn, /setNavigating\(true\)/)
  assert.doesNotMatch(confirmFn, /finally/)
})

test('auth form check email title and resend', () => {
  const form = fs.readFileSync(path.join(process.cwd(), 'components/auth-form.tsx'), 'utf8')
  assert.match(form, /CHECK_EMAIL_TITLE/)
  assert.match(form, /CHECK_EMAIL_RESEND_LABEL/)
  assert.doesNotMatch(form, /Open it, then/)
})