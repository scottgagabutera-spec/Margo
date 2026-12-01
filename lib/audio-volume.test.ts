import assert from 'node:assert/strict'
import test from 'node:test'
import { clampHtmlMediaVolume } from './audio-volume.ts'

test('clampHtmlMediaVolume bounds and NaN', () => {
  assert.equal(clampHtmlMediaVolume(1.5), 1)
  assert.equal(clampHtmlMediaVolume(-0.1), 0)
  assert.equal(clampHtmlMediaVolume(Number.NaN), 0)
  assert.equal(clampHtmlMediaVolume(0.42), 0.42)
})