import test from 'node:test'
import assert from 'node:assert/strict'
import { buildFeedLyricsRows, type FeedLyricsPostRow } from './feed-lyrics-mix.ts'

function lyricPost(id: string): FeedLyricsPostRow {
  return {
    kind: 'post',
    key: id,
    post: { id } as FeedLyricsPostRow['post'],
    sortAt: 1,
    isReplay: false,
  }
}

const mockEchoes = {
  setId: 'set',
  questionId: 'q',
  title: 'What are you listening to?',
  answerCount: 2,
  preview: [],
  avatarUrls: [],
}

test('two lyric posts have no mix blocks yet', () => {
  const rows = buildFeedLyricsRows({
    lyricPosts: [lyricPost('a'), lyricPost('b')],
    memories: [],
    peoplePool: [{ id: 'u1', username: 'u', displayName: 'U', avatarUrl: null }],
    signedIn: true,
    promoAnchor: 0,
    echoesBlock: mockEchoes,
    shortsStripAvailable: false,
  })
  assert.equal(rows.filter((r) => r.kind !== 'post').length, 0)
})

test('memories row slot shows skeleton while lyrics mix loads', () => {
  const rows = buildFeedLyricsRows({
    lyricPosts: Array.from({ length: 4 }, (_, i) => lyricPost(`p${i}`)),
    memories: [],
    peoplePool: [],
    signedIn: true,
    promoAnchor: 0,
    memoriesRowPending: true,
    shortsStripAvailable: false,
  })
  const mem = rows.find((r) => r.kind === 'memories-row')
  assert.ok(
    mem && mem.kind === 'memories-row' && mem.pending && mem.memories.length === 0,
  )
})

test('people strip slot shows skeleton while suggestions load', () => {
  const rows = buildFeedLyricsRows({
    lyricPosts: Array.from({ length: 4 }, (_, i) => lyricPost(`p${i}`)),
    memories: [{ id: 'm1' } as never],
    peoplePool: [],
    signedIn: true,
    promoAnchor: 0,
    peopleStripPending: true,
    shortsStripAvailable: false,
  })
  const people = rows.find((r) => r.kind === 'people')
  assert.ok(people && people.kind === 'people' && people.pending && people.people.length === 0)
})

test('zero lyric posts reserves echoes skeleton while feed block loads', () => {
  const rows = buildFeedLyricsRows({
    lyricPosts: [],
    memories: [],
    peoplePool: [],
    signedIn: true,
    promoAnchor: 0,
    echoesBlock: null,
    echoesBlockPending: true,
  })
  const echoes = rows.find((r) => r.kind === 'echoes-ask')
  assert.ok(echoes && echoes.kind === 'echoes-ask' && echoes.pending && echoes.block === null)
})

test('zero lyric posts shows echoes ask when snapshot exists', () => {
  const rows = buildFeedLyricsRows({
    lyricPosts: [],
    memories: [{ id: 'm1' } as never],
    peoplePool: [{ id: 'u1', username: 'u', displayName: 'U', avatarUrl: null }],
    signedIn: true,
    promoAnchor: 0,
    echoesBlock: mockEchoes,
  })
  assert.equal(rows.some((r) => r.kind === 'memories-row'), false)
  assert.equal(rows.some((r) => r.kind === 'echoes-ask'), true)
})

test('four lyric posts insert memories after third then people', () => {
  const rows = buildFeedLyricsRows({
    lyricPosts: Array.from({ length: 4 }, (_, i) => lyricPost(`p${i}`)),
    memories: [{ id: 'm1' } as never],
    peoplePool: [{ id: 'u1', username: 'u', displayName: 'U', avatarUrl: null }],
    signedIn: false,
    promoAnchor: 0,
    echoesBlock: mockEchoes,
    shortsStripAvailable: false,
  })
  const table = rows
    .map((r) => r.kind)
    .filter((k) => k !== 'post')
  assert.deepEqual(table, ['memories-row', 'people'])
})
