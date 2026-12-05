import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('promote queue card mounts privacy section with reserved height', async () => {
  const card = await readFile(
    new URL('../../components/promote/promote-queue-card.tsx', import.meta.url),
    'utf8',
  )
  assert.match(card, /PromotePublishPrivacySection/)
  const section = await readFile(
    new URL('../../components/promote/promote-publish-privacy-section.tsx', import.meta.url),
    'utf8',
  )
  assert.match(section, /SECTION_MIN_HEIGHT_PX/)
  assert.match(card, /PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX/)
  const picker = await readFile(
    new URL('../../components/promote/promote-queue-platform-picker.tsx', import.meta.url),
    'utf8',
  )
  assert.match(picker, /PLATFORM_SKELETON_ROWS/)
})