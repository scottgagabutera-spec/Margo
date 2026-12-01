import assert from 'node:assert/strict'
import test from 'node:test'
import { validatePromoteMomentAudio } from './moment-audio-ready.ts'

test('validatePromoteMomentAudio rejects missing audio URL', () => {
  const r = validatePromoteMomentAudio({
    lines: [{ lyric: 'x', songTitle: 's', artistName: 'a', audioUrl: null, snippetStart: 1, snippetEnd: 3 }],
    themeId: 'gold',
    shapeId: 'shorts',
    exportAtmosphereId: 'still',
    seedKey: 't',
  })
  assert.equal(r.ok, false)
})