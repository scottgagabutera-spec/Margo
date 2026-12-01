import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()

test('studio youtube privacy default unlisted in picker module', () => {
  const src = fs.readFileSync(path.join(root, 'lib/promote/promote-publish-privacy.ts'), 'utf8')
  assert.match(src, /YOUTUBE_PUBLISH_PRIVACY_DEFAULT/)
  assert.match(src, /unlisted/)
})

test('publish route parses client privacy fields', () => {
  const route = fs.readFileSync(
    path.join(root, 'app/api/promote/queue/[id]/publish/route.ts'),
    'utf8',
  )
  assert.match(route, /parseYouTubePublishPrivacy/)
  assert.match(route, /parseTikTokPublishPrivacyServer/)
  assert.match(route, /youtubePrivacy/)
  assert.match(route, /tiktokPrivacy/)
})

test('publish client forwards privacy JSON', () => {
  const client = fs.readFileSync(path.join(root, 'lib/promote/publish-client.ts'), 'utf8')
  assert.match(client, /youtubePrivacy: privacy\?\.youtubePrivacy/)
  assert.match(client, /tiktokPrivacy: privacy\?\.tiktokPrivacy/)
})