import assert from 'node:assert/strict'
import test from 'node:test'
import { isWelcomeOnboardingExemptPath } from './welcome-needs-onboarding.ts'
import { welcomeEnforcerPathAllowsCheck } from './welcome-enforcer-path-gate.ts'

test('exempt paths never enqueue onboarding redirect', () => {
  assert.equal(isWelcomeOnboardingExemptPath('/signin'), true)
  assert.equal(isWelcomeOnboardingExemptPath('/welcome'), true)
  assert.equal(isWelcomeOnboardingExemptPath('/auth/callback'), true)
  assert.equal(isWelcomeOnboardingExemptPath('/feed'), false)
})

test('enforcer may re-check when consumer path changes', () => {
  assert.equal(welcomeEnforcerPathAllowsCheck('/feed', '/feed'), false)
  assert.equal(welcomeEnforcerPathAllowsCheck('/feed', '/discover'), true)
})