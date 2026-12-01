import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

test('promote queue card reserves fixed status and hint height', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'components/promote/promote-queue-card.tsx'), 'utf8')
  assert.match(src, /PROMOTE_CARD_STATUS_MIN_HEIGHT_PX/)
  assert.match(src, /PROMOTE_CARD_APPROVED_HINT_MIN_HEIGHT_PX/)
})