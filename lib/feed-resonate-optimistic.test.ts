import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  mergeResonateRealtimeUpdate,
  resonateCountAfterDelta,
  resonateDeltaForToggle,
  resolveResonateAfterWrite,
} from './feed-resonate-optimistic.ts'

describe('feed-resonate-optimistic', () => {
  it('resonateCountAfterDelta floors at zero', () => {
    assert.equal(resonateCountAfterDelta(2, -1), 1)
    assert.equal(resonateCountAfterDelta(0, -1), 0)
    assert.equal(resonateCountAfterDelta(undefined, 1), 1)
  })

  it('resonateDeltaForToggle signs add and remove', () => {
    assert.equal(resonateDeltaForToggle(false), 1)
    assert.equal(resonateDeltaForToggle(true), -1)
  })

  it('mergeResonateRealtimeUpdate applies server when not inflight', () => {
    const out = mergeResonateRealtimeUpdate({
      priorResonateCount: 3,
      serverResonateCount: 5,
      writeInflight: false,
    })
    assert.equal(out.resonateCount, 5)
    assert.equal(out.pendingServer, undefined)
  })

  it('mergeResonateRealtimeUpdate buffers server while inflight', () => {
    const out = mergeResonateRealtimeUpdate({
      priorResonateCount: 4,
      serverResonateCount: 5,
      writeInflight: true,
    })
    assert.equal(out.resonateCount, 4)
    assert.equal(out.pendingServer, 5)
  })

  it('resolveResonateAfterWrite prefers pending server count', () => {
    assert.equal(resolveResonateAfterWrite(4, 5), 5)
    assert.equal(resolveResonateAfterWrite(4, undefined), 4)
  })

  it('rapid toggle sequence keeps final count via deltas', () => {
    let count = 10
    let resonated = false
    for (let i = 0; i < 3; i++) {
      count = resonateCountAfterDelta(count, resonateDeltaForToggle(resonated))
      resonated = !resonated
    }
    assert.equal(count, 11)
    assert.equal(resonated, true)
  })
})