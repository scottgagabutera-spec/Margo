import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { buildLegalConsentSettings } from '@/lib/legal/consent'
import { emailConfirmLandingUrl, resolveAuthEmailRedirectOrigin } from '@/lib/auth-email-redirect'
import { parsePasswordErrorMessage, validatePassword } from '@/lib/auth-password-policy'
import { signupEmailInUseMessage } from '@/lib/auth-login-errors'
import { SIGNUP_ALREADY_HAVE_ACCOUNT } from '@/lib/auth-email-confirm-copy'
import {
  SIGNUP_ALREADY_CONFIRMED_CODE,
  resendSignupIndicatesConfirmedAccount,
} from '@/lib/auth-signup-duplicate'

/**
 * Auth core — password sign-up on the server (httpOnly cookies when a
 * session is returned). Never returns refresh_token.
 */
export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string; acceptedTerms?: boolean }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const email = body.email?.trim()
  const password = body.password
  if (!email || !password) {
    return NextResponse.json({ error: 'email and password required' }, { status: 400 })
  }

  const passwordCheck = validatePassword(password)
  if (!passwordCheck.ok) {
    return NextResponse.json({ error: passwordCheck.message }, { status: 400 })
  }

  if (body.acceptedTerms !== true) {
    return NextResponse.json(
      { error: 'You must agree to the Terms of Service and Privacy Policy to create an account.' },
      { status: 400 },
    )
  }

  const legal = buildLegalConsentSettings()
  const origin = resolveAuthEmailRedirectOrigin(req)
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: emailConfirmLandingUrl(origin),
      data: {
        terms_accepted_at: legal.termsAcceptedAt,
        terms_version: legal.termsVersion,
      },
    },
  })
  if (error) {
    const inUse = signupEmailInUseMessage(error.message)
    if (inUse) {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: emailConfirmLandingUrl(origin) },
      })
      if (!resendErr) {
        return NextResponse.json({
          needs_confirmation: true,
          user: {
            id: '',
            email,
            is_anonymous: false,
          },
        })
      }
      if (resendSignupIndicatesConfirmedAccount(resendErr.message)) {
        return NextResponse.json(
          { error: SIGNUP_ALREADY_HAVE_ACCOUNT, code: SIGNUP_ALREADY_CONFIRMED_CODE },
          { status: 409 },
        )
      }
      return NextResponse.json({ error: inUse }, { status: 400 })
    }
    return NextResponse.json({ error: parsePasswordErrorMessage(error.message) }, { status: 400 })
  }

  if (!data.session?.access_token || !data.user) {
    // Email confirmation required — account created, no session yet.
    return NextResponse.json({
      user: data.user
        ? {
            id: data.user.id,
            email: data.user.email ?? null,
            is_anonymous: data.user.is_anonymous ?? false,
          }
        : null,
      access_token: null,
      needs_confirmation: true,
    })
  }

  return NextResponse.json({
    user: {
      id: data.user.id,
      email: data.user.email ?? null,
      is_anonymous: data.user.is_anonymous ?? false,
    },
    access_token: data.session.access_token,
    needs_confirmation: false,
  })
}
