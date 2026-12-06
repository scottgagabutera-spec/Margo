import assert from 'node:assert/strict'
import test from 'node:test'
import type { LyricMoment } from '@/lib/lyric-moments-board.ts'
import { orderLyricMomentsForDiscover } from './discover-moments-order.ts'

function moment(songId: string, lineId: number, artist: string, owner: string): LyricMoment {
  return {
    songId,
    lineId,
    line: 'lyric',
    songTitle: songId,
    artist,
    ownerProfileId: owner,
    vibes: ['HOPE'],
    audioUrl: 'https://cdn.example/a.mp3',
    artwork: '',
  }
}

test('orderLyricMomentsForDiscover: one per song, new window first, stable per UTC day', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')
  const utcDay = '2026-06-15'
  const created = new Map<string, string>([
    ['new-song', new Date(now.getTime() - 2 * 86_400_000).toISOString()],
    ['old-song', new Date(now.getTime() - 40 * 86_400_000).toISOString()],
  ])
  const built = [
    moment('new-song', 0, 'Nova', 'p1'),
    moment('new-song', 1, 'Nova', 'p1'),
    moment('old-song', 0, 'Classic', 'p2'),
  ]
  const ordered = orderLyricMomentsForDiscover(built, created, utcDay, now)
  assert.equal(ordered.length, 2)
  const keys = new Set(ordered.map((m) => m.songId))
  assert.equal(keys.size, 2)
  assert.equal(ordered[0].songId, 'new-song')

  const again = orderLyricMomentsForDiscover(built, created, utcDay, now)
  assert.deepEqual(
    again.map((m) => `${m.songId}::${m.lineId}`),
    ordered.map((m) => `${m.songId}::${m.lineId}`),
  )

  const otherDay = orderLyricMomentsForDiscover(built, created, '2026-06-16', now)
  assert.equal(otherDay.length, 2)
  const newPickSameSong = ordered.find((m) => m.songId === 'new-song')!
  const otherPick = otherDay.find((m) => m.songId === 'new-song')!
  if (built.filter((m) => m.songId === 'new-song').length > 1) {
    assert.notEqual(newPickSameSong.lineId, otherPick.lineId)
  }
})