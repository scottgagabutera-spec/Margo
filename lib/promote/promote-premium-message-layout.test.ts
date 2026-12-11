import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const root = path.resolve(import.meta.dirname, '../..')

test('promote premium message layer is fixed at ~42% viewport height', () => {
  const src = fs.readFileSync(
    path.join(root, 'components/promote/promote-premium-message.tsx'),
    'utf8',
  )
  assert.match(src, /top:\s*'42vh'/)
  assert.match(src, /role="status"/)
  assert.match(src, /aria-live="polite"/)
})

test('promote queue card keeps fixed 52px footer row', () => {
  const src = fs.readFileSync(
    path.join(root, 'components/promote/promote-queue-card.tsx'),
    'utf8',
  )
  assert.match(src, /PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX = 52/)
  assert.match(src, /height: PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX/)
})