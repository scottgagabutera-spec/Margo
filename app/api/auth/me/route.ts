import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { nowMs, perfLog, perfRequested } from '@/lib/perf-trace'
import { userNeedsTermsAcceptance } from '@/lib/legal/consent'
import { profileIsAdminByUserId } from '@/lib/admin-profile-check'
import {
  OPERATOR_SESSION_COOKIE,
  formatOperatorSessionCookie,
} from '@/lib/operator-session-cookie'
import { supabaseCookieOptions } from '@/lib/supabase/cookie-options'

/**
 * Auth core — bootstrap memory access token from httpOnly cookies.
 * Never returns refresh_token.
 *
 * Diagnosis: ?perf=1 or x-margo-perf: 1 adds `_perf` + Server-Timing (temporary).
 */
export async function GET(request: Request) {
  const wantPerf = perfRequested(request)
  const t0 = nowMs()

  const supabase = await createClient()

  const tSess0 = nowMs()
  const { data: { session } } = await supabase.auth.getSession()
  const getSessionMs = Math.round(nowMs() - tSess0)

  if (!session?.access_token) {
    const res = NextResponse.json({ user: null }, { status: 401 })
    res.cookies.set(OPERATOR_SESSION_COOKIE, '', { ...supabaseCookieOptions, maxAge: 0 })
    if (wantPerf) {
      const _perf = { getUserMs: 0, getSessionMs, totalMs: Math.round(nowMs() - t0), outcome: 'no_session' }
      perfLog('auth/me', _perf)
      res.headers.set('Server-Timing', `getSession;dur=${getSessionMs},total;dur=${_perf.totalMs}`)
    }
    return res
  }

  const tUser0 = nowMs()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  const getUserMs = Math.round(nowMs() - tUser0)

  if (userError || !user) {
    const res = NextResponse.json({ user: null }, { status: 401 })
    res.cookies.set(OPERATOR_SESSION_COOKIE, '', { ...supabaseCookieOptions, maxAge: 0 })
    if (wantPerf) {
      const _perf = { getUserMs, getSessionMs, totalMs: Math.round(nowMs() - t0), outcome: 'no_user' }
      perfLog('auth/me', _perf)
      res.headers.set(
        'Server-Timing',
        `getSession;dur=${getSessionMs},getUser;dur=${getUserMs},total;dur=${_perf.totalMs}`,
      )
    }
    return res
  }

  const has_password_auth = (user.identities ?? []).some(
    (identity) => identity.provider === 'email',
  )

  const needs_terms_acceptance = userNeedsTermsAcceptance(user)

  const totalMs = Math.round(nowMs() - t0)
  const body: Record<string, unknown> = {
    user: {
      id: user.id,
      email: user.email ?? null,
      is_anonymous: user.is_anonymous ?? false,
    },
    has_password_auth,
    needs_terms_acceptance,
    access_token: session.access_token,
  }

  if (wantPerf) {
    const _perf = { getUserMs, getSessionMs, totalMs, outcome: 'ok' }
    body._perf = _perf
    perfLog('auth/me', _perf)
  }

  const res = NextResponse.json(body)
  const isOperator = await profileIsAdminByUserId(user.id)
  res.cookies.set(OPERATOR_SESSION_COOKIE, formatOperatorSessionCookie(user.id, isOperator), {
    ...supabaseCookieOptions,
    maxAge: 60 * 60 * 24 * 14,
  })
  if (wantPerf) {
    res.headers.set(
      'Server-Timing',
      `getUser;dur=${getUserMs},getSession;dur=${getSessionMs},total;dur=${totalMs}`,
    )
  }
  return res
}
