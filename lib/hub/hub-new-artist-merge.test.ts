import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isPublicNewArtistProfileRow,
  shouldAnnounceHubNewArtistFromRealtime,
} from './hub-new-artist-merge.ts'

test('realtime skips private new artists', () => {
  assert.equal(
    shouldAnnounceHubNewArtistFromRealtime(
      { id: '1', username: 'a', is_artist: true, is_private: true },
      { is_artist: false },
    ),
    false,
  )
})

test('realtime announces public first-time artist', () => {
  assert.equal(
    shouldAnnounceHubNewArtistFromRealtime(
      { id: '1', username: 'a', is_artist: true, is_private: false },
      { is_artist: false },
    ),
    true,
  )
})

test('realtime ignores artist flag updates on existing artists', () => {
  assert.equal(
    shouldAnnounceHubNewArtistFromRealtime(
      { id: '1', username: 'a', is_artist: true, is_private: false },
      { is_artist: true },
    ),
    false,
  )
})

test('catch-up public row guard rejects private profiles', () => {
  assert.equal(isPublicNewArtistProfileRow({ id: '1', username: 'x', is_artist: true, is_private: true }), false)
  assert.equal(isPublicNewArtistProfileRow({ id: '1', username: 'x', is_artist: true, is_private: false }), true)
})