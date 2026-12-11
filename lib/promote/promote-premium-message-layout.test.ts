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

test('promote queue uses two fixed 52px action pills', () => {
  const card = fs.readFileSync(
    path.join(root, 'components/promote/promote-queue-card.tsx'),
    'utf8',
  )
  const pills = fs.readFileSync(
    path.join(root, 'components/promote/promote-queue-action-pills.tsx'),
    'utf8',
  )
  assert.match(card, /PromoteQueueActionPills/)
  assert.match(pills, /PROMOTE_ACTION_PILL_HEIGHT_PX = 52/)
  assert.match(pills, /1 Approve/)
  assert.match(pills, /2 Publish/)
})