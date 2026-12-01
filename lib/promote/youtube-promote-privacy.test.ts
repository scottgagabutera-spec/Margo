import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { YOUTUBE_PROMOTE_DEFAULT_PRIVACY } from './youtube-promote-privacy.ts'

test('YouTube auto-promote defaults to public', () => {
  assert.equal(YOUTUBE_PROMOTE_DEFAULT_PRIVACY, 'public')
})

test('queue publish route passes default privacy constant', () => {
  const route = fs.readFileSync(
    path.join(process.cwd(), 'app/api/promote/queue/[id]/publish/route.ts'),
    'utf8',
  )
  assert.match(route, /privacyStatus: target\.platform === 'youtube' \? youtubePrivacy/)
})