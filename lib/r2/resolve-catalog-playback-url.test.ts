import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isDirectR2ApiHost,
  isSupabaseStorageMediaUrl,
  resolveCatalogPlaybackMediaUrl,
} from '@/lib/r2/resolve-catalog-playback-url'

test('supabase storage urls rewrite to public catalog host', () => {
  const supaHost = 'abc.supabase.co'
  const supaPath = '/storage/v1/object/public/song-audio/user/song.mp3'
  const supa = `https://${supaHost}${supaPath}`
  assert.equal(isSupabaseStorageMediaUrl(supa), true)
  const out = resolveCatalogPlaybackMediaUrl(supa, {
    profileId: '11111111-1111-4111-8111-111111111111',
    songId: '22222222-2222-4222-8222-222222222222',
    songTitle: 'Hello World',
    artistName: 'TryMargo',
  })
  assert.ok(out)
  assert.match(out!, /^https:\/\/audio\.trymargo\.com\/Margo\/artists\//)
  assert.doesNotMatch(out!, /supabase/)
})

test('direct R2 API host is rejected', () => {
  const raw =
    'https://example-account.r2.cloudflarestorage.com/Margo/audio/x.mp3'
  assert.equal(isDirectR2ApiHost(raw), true)
  assert.equal(resolveCatalogPlaybackMediaUrl(raw), null)
})

test('canonical catalog host passes through', () => {
  const url = 'https://audio.trymargo.com/Margo/artists/foo-bar/audio/song.mp3'
  assert.equal(resolveCatalogPlaybackMediaUrl(url), url)
})