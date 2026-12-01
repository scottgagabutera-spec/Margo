import assert from 'node:assert/strict'
import test from 'node:test'
import { snippetTimesRelativeToDecode } from './fetch-audio-snippet.ts'

test('snippetTimesRelativeToDecode maps song times onto range-decoded buffer', () => {
  const rel = snippetTimesRelativeToDecode(12, 18, 10.5)
  assert.equal(rel.trimStartSec, 1.5)
  assert.equal(rel.trimEndSec, 7.5)
})