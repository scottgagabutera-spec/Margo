import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isPromoteQueueAudioReady,
  promoteQueueAudioMapKey,
} from './promote-queue-audio-ready.ts'
import type { PromoteQueueRow } from './types.ts'

function stubItem(overrides: Partial<PromoteQueueRow> = {}): PromoteQueueRow {
  return {
    id: 'queue-1',
    sourcePostId: 'post-1',
    snippetStartSec: 10,
    snippetEndSec: 16,
    lyricText: 'line',
    songTitle: 'Song',
    artistName: 'Artist',
    status: 'approved',
    profileId: 'artist-1',
    targets: [],
    defaultThemeId: 'gold',
    defaultAtmosphereId: 'still',
    defaultShapeId: 'vertical',
    overrideThemeId: null,
    overrideAtmosphereId: null,
    overrideShapeId: null,
    artworkUrl: null,
    sourceSongId: 'song-1',
    selectionReason: null,
    ...overrides,
  } as PromoteQueueRow
}

test('promoteQueueAudioMapKey prefers sourcePostId', () => {
  assert.equal(promoteQueueAudioMapKey(stubItem()), 'post-1')
  assert.equal(promoteQueueAudioMapKey(stubItem({ sourcePostId: null })), 'queue-1')
})

test('isPromoteQueueAudioReady rejects empty map before hydration', () => {
  const item = stubItem()
  assert.equal(isPromoteQueueAudioReady(item, {}, false), false)
  assert.equal(isPromoteQueueAudioReady(item, {}, true), false)
})

test('isPromoteQueueAudioReady accepts hydrated entry with url and window', () => {
  const item = stubItem()
  const map = {
    'post-1': {
      songId: 'song-1',
      audioUrl: 'https://audio.trymargo.com/Margo/audio/x.mp3',
      snippetStart: 12,
      snippetEnd: 18,
    },
  }
  assert.equal(isPromoteQueueAudioReady(item, map, true), true)
})

test('isPromoteQueueAudioReady rejects invalid snippet window', () => {
  const item = stubItem({ snippetStartSec: null, snippetEndSec: null })
  const map = {
    'post-1': {
      songId: 'song-1',
      audioUrl: 'https://audio.trymargo.com/Margo/audio/x.mp3',
      snippetStart: null,
      snippetEnd: null,
    },
  }
  assert.equal(isPromoteQueueAudioReady(item, map, true), false)
})