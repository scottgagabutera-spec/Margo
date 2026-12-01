import type { BrowserOptions, EdgeOptions, NodeOptions, ErrorEvent } from '@sentry/nextjs'

function readDsn(): string | undefined {
  const dsn =
    process.env.SENTRY_DSN?.trim() ||
    process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() ||
    undefined
  return dsn || undefined
}

/** Kill-switch without removing env vars (e.g. local dev). */
export function isSentryConfigured(): boolean {
  if (process.env.SENTRY_ENABLED === 'false') return false
  return !!readDsn()
}

function sentryEnvironment(): string {
  return (
    process.env.SENTRY_ENVIRONMENT?.trim() ||
    process.env.VERCEL_ENV?.trim() ||
    process.env.NODE_ENV ||
    'development'
  )
}

function baseOptions(): { dsn: string | undefined; enabled: boolean; environment: string } {
  return {
    dsn: readDsn(),
    enabled: isSentryConfigured(),
    environment: sentryEnvironment(),
  }
}

/** Shared defaults — no performance tracing or replay in pass 1. */
function sharedIntegrationsDefaults() {
  return {
    tracesSampleRate: 0,
    sendDefaultPii: false,
    debug: process.env.SENTRY_DEBUG === 'true',
  }
}

function clientBeforeSend(event: ErrorEvent): ErrorEvent | null {
  if (typeof window !== 'undefined') {
    const path = window.location.pathname || '(unknown)'
    event.tags = { ...event.tags, margo_path: path }
    event.request = { ...event.request, url: window.location.href.split('?')[0] }
  }
  const exc = event.exception?.values?.[0]
  if (exc?.type === 'Event' || exc?.value?.includes('Event `Event`')) {
    event.level = 'warning'
    event.tags = { ...event.tags, margo_non_error_event: '1' }
  }
  return event
}

export function getSentryClientOptions(): BrowserOptions {
  return {
    ...baseOptions(),
    ...sharedIntegrationsDefaults(),
    beforeSend: clientBeforeSend,
  }
}

export function getSentryServerOptions(): NodeOptions {
  return {
    ...baseOptions(),
    ...sharedIntegrationsDefaults(),
  }
}

export function getSentryEdgeOptions(): EdgeOptions {
  return {
    ...baseOptions(),
    ...sharedIntegrationsDefaults(),
  }
}
