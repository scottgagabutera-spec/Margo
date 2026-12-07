import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  mergeResonateRealtimeUpdate,
  resonateCountAfterDelta,
  resonateDeltaForToggle,
  resolveResonateAfterWrite,
  RESONATE_SETTLE_MS,
  shouldIgnoreResonateRealtime,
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
      optimisticTarget: 5,
    })
    assert.equal(out.resonateCount, 4)
    assert.equal(out.pendingServer, 5)
  })

  it('resolveResonateAfterWrite keeps optimistic when stale pending during settle', () => {
    const wroteAt = 1_000_000
    const now = wroteAt + 500
    assert.equal(
      resolveResonateAfterWrite({
        optimistic: 2,
        pendingServer: 1,
        optimisticTarget: 2,
        wroteAt,
        now,
      }),
      2,
    )
    assert.equal(
      resolveResonateAfterWrite({
        optimistic: 2,
        pendingServer: 2,
        optimisticTarget: 2,
        wroteAt,
        now: wroteAt + RESONATE_SETTLE_MS + 1,
      }),
      2,
    )
  })

  it('heart sequence: optimistic 1→2 never dips on stale pending', () => {
    let ui = 1
    ui = resonateCountAfterDelta(ui, resonateDeltaForToggle(false))
    assert.equal(ui, 2)
    const wroteAt = Date.now()
    const pendingStale = 1
    const afterWrite = resolveResonateAfterWrite({
      optimistic: ui,
      pendingServer: pendingStale,
      optimisticTarget: 2,
      wroteAt,
    })
    assert.equal(afterWrite, 2)
    assert.equal(
      shouldIgnoreResonateRealtime({
        serverCount: 1,
        optimisticTarget: 2,
        writeInflight: true,
        wroteAt,
      }),
      true,
    )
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