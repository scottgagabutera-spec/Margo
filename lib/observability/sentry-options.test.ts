import assert from 'node:assert/strict'
import test from 'node:test'
import { getSentryClientOptions } from './sentry-options.ts'

test('getSentryClientOptions registers beforeSend', () => {
  const opts = getSentryClientOptions()
  assert.equal(typeof opts.beforeSend, 'function')
})