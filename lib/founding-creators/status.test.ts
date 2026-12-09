import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  computeNextFoundingCreatorStatus,
  foundingCreatorPublicBadgeVisible,
} from './status.ts'

describe('founding creator status lifecycle', () => {
  const termShort = {
    weeks_completed: 5,
    required_weeks: 20,
    term_ended: true,
  }
  const termMet = {
    weeks_completed: 20,
    required_weeks: 20,
    term_ended: false,
  }

  test('active becomes sealed when required weeks are met', () => {
    assert.equal(computeNextFoundingCreatorStatus('active', termMet), 'sealed')
  })

  test('active becomes lapsed when term ends before required weeks', () => {
    assert.equal(computeNextFoundingCreatorStatus('active', termShort), 'lapsed')
  })

  test('active stays active while term is open and weeks remain', () => {
    assert.equal(
      computeNextFoundingCreatorStatus('active', {
        weeks_completed: 3,
        required_weeks: 20,
        term_ended: false,
      }),
      'active',
    )
  })

  test('ended never auto-transitions', () => {
    assert.equal(computeNextFoundingCreatorStatus('ended', termMet), 'ended')
    assert.equal(computeNextFoundingCreatorStatus('ended', termShort), 'ended')
  })

  test('sealed and lapsed are not downgraded by cron helper', () => {
    assert.equal(computeNextFoundingCreatorStatus('sealed', termShort), 'sealed')
    assert.equal(computeNextFoundingCreatorStatus('lapsed', termMet), 'lapsed')
  })

  test('public badge visibility matches trigger rules', () => {
    assert.equal(foundingCreatorPublicBadgeVisible('active'), true)
    assert.equal(foundingCreatorPublicBadgeVisible('sealed'), true)
    assert.equal(foundingCreatorPublicBadgeVisible('lapsed'), false)
    assert.equal(foundingCreatorPublicBadgeVisible('ended'), false)
  })
})