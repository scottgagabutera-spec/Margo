import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeFoundingCreatorProgress } from './normalize-progress.ts'

test('normalizeFoundingCreatorProgress maps snake_case RPC row', () => {
  const row = normalizeFoundingCreatorProgress({
    weeks_completed: 0,
    required_weeks: 20,
    percent: 0,
    program_week: 1,
    term_weeks: 26,
    posted_this_week: false,
  })
  assert.ok(row)
  assert.equal(row?.percent, 0)
  assert.equal(row?.program_week, 1)
})

test('normalizeFoundingCreatorProgress accepts single-element array wrapper', () => {
  const row = normalizeFoundingCreatorProgress([
    {
      weeks_completed: 2,
      required_weeks: 20,
      percent: 10,
      program_week: 3,
      term_weeks: 26,
      posted_this_week: true,
    },
  ])
  assert.equal(row?.weeks_completed, 2)
})

test('normalizeFoundingCreatorProgress returns null for incomplete payload', () => {
  assert.equal(normalizeFoundingCreatorProgress({ weeks_completed: 0 }), null)
})