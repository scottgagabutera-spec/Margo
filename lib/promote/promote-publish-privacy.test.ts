import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { YOUTUBE_PROMOTE_DEFAULT_PRIVACY } from './youtube-promote-privacy.ts'

const root = process.cwd()

test('studio YouTube publish privacy picker defaults to public', () => {
  assert.equal(YOUTUBE_PROMOTE_DEFAULT_PRIVACY, 'public')
  const src = fs.readFileSync(path.join(root, 'lib/promote/promote-publish-privacy.ts'), 'utf8')
  assert.match(src, /YOUTUBE_PUBLISH_PRIVACY_DEFAULT: YouTubePublishPrivacy = YOUTUBE_PROMOTE_DEFAULT_PRIVACY/)
})

test('publish route parses client privacy fields', () => {
  const route = fs.readFileSync(
    path.join(root, 'app/api/promote/queue/[id]/publish/route.ts'),
    'utf8',
  )
  assert.match(route, /parseYouTubePublishPrivacy/)
  assert.match(route, /parseTikTokPublishPostWire/)
  assert.match(route, /resolveTikTokPostInfoForApi/)
  assert.match(route, /youtubePrivacy/)
  assert.match(route, /tiktokPost/)
})

test('publish client forwards YouTube privacy and TikTok post JSON', () => {
  const client = fs.readFileSync(path.join(root, 'lib/promote/publish-client.ts'), 'utf8')
  assert.match(client, /youtubePrivacy: payload\?\.youtubePrivacy/)
  assert.match(client, /tiktokPost: payload\?\.tiktokPost/)
})