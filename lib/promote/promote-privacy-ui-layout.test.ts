import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('promote queue card mounts privacy section with reserved height', async () => {
  const card = await readFile(
    new URL('../../components/promote/promote-queue-card.tsx', import.meta.url),
    'utf8',
  )
  assert.match(card, /PromoteQueuePlatformFrame/)
  const frame = await readFile(
    new URL('../../components/promote/promote-queue-platform-frame.tsx', import.meta.url),
    'utf8',
  )
  assert.match(frame, /PromotePublishPrivacySection/)
  assert.match(frame, /hideRows/)
  assert.match(frame, /PROMOTE_PLATFORM_FRAME_SCROLL_HEIGHT_PX/)
  assert.match(frame, /overflowAnchor:\s*'none'/)
  assert.match(card, /scrollToPromoteFieldInFrame/)
  const section = await readFile(
    new URL('../../components/promote/promote-publish-privacy-section.tsx', import.meta.url),
    'utf8',
  )
  assert.match(section, /SECTION_MIN_HEIGHT_PX/)
  assert.match(card, /PromoteQueuePreviewFrame/)
  assert.match(card, /PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX/)
  assert.match(card, /SpeakerIcon/)
  const skeleton = await readFile(
    new URL('../../components/promote/promote-queue-skeleton.tsx', import.meta.url),
    'utf8',
  )
  assert.match(skeleton, /PromoteQueueSkeleton/)
  const picker = await readFile(
    new URL('../../components/promote/promote-queue-platform-picker.tsx', import.meta.url),
    'utf8',
  )
  assert.match(picker, /PLATFORM_SKELETON_ROWS/)
  assert.match(picker, /PROMOTE_PLATFORM_ORDER/)
  const types = await readFile(new URL('../../lib/promote/types.ts', import.meta.url), 'utf8')
  assert.match(types, /PROMOTE_CANDIDATE_EXPIRY_MS = 2 \* 60 \* 60 \* 1000/)
  assert.match(types, /PROMOTE_RESOLVED_RETENTION_MS = 2 \* 60 \* 60 \* 1000/)
})