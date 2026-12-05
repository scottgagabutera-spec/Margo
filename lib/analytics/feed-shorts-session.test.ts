import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  beginShortsPlay,
  endShortsWatch,
  updateShortsProgress,
} from './feed-shorts-session.ts'

describe('feed-shorts-session', () => {
  test('replay detected on same clip', () => {
    const first = beginShortsPlay(null, 'a_1', 0)
    const second = beginShortsPlay(first.mark, 'a_1', 100)
    assert.equal(second.replay, true)
    assert.equal(second.mark.playGeneration, 2)
  })

  test('completed when progress high enough', () => {
    let mark = beginShortsPlay(null, 'a_1', 0).mark
    mark = updateShortsProgress(mark, 0.95)
    const end = endShortsWatch(mark, 5000)
    assert.equal(end?.completed, true)
  })
})