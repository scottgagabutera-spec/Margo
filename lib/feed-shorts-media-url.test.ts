import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isBlockedFeedShortsMediaUrl,
  resolveFeedShortsPlaybackUrl,
} from './feed-shorts-media-url.ts'

const ctx = {
  profileId: '11111111-1111-4111-8111-111111111111',
  songId: '22222222-2222-4222-8222-222222222222',
  songTitle: 'Test Song',
  artistName: 'Artist',
}

test('blocks raw supabase storage playback url', () => {
  const supaHost = 'abc.supabase.co'
  const supaPath = '/storage/v1/object/public/song-audio/u/x.mp3'
  const raw = `https://${supaHost}${supaPath}`
  assert.equal(resolveFeedShortsPlaybackUrl(raw, ctx)?.includes('audio.trymargo.com'), true)
  assert.equal(isBlockedFeedShortsMediaUrl(raw), true)
  assert.equal(isBlockedFeedShortsMediaUrl('https://audio.trymargo.com/Margo/artists/a-b/audio/x.mp3'), false)
})

test('passes canonical catalog host', () => {
  const url = 'https://audio.trymargo.com/Margo/artists/foo-bar/audio/song.mp3'
  assert.equal(resolveFeedShortsPlaybackUrl(url, ctx), url)
})