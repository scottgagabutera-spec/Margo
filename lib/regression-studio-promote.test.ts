import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('studio promote audio gate and privacy default wired', async () => {
  const card = await readFile(new URL('../components/promote/promote-queue-card.tsx', import.meta.url), 'utf8')
  assert.match(card, /validatePromoteMomentAudio/)
  const privacy = await readFile(new URL('./promote/youtube-promote-privacy.ts', import.meta.url), 'utf8')
  assert.match(privacy, /YOUTUBE_PROMOTE_DEFAULT_PRIVACY = 'unlisted'/)
  const route = await readFile(
    new URL('../app/api/promote/queue/[id]/publish/route.ts', import.meta.url),
    'utf8',
  )
  assert.match(route, /YOUTUBE_PROMOTE_DEFAULT_PRIVACY/)
  const picker = await readFile(
    new URL('../components/promote/promote-queue-platform-picker.tsx', import.meta.url),
    'utf8',
  )
  assert.match(picker, /hasPublishableSelection|platform/)
})