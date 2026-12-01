import { NextRequest, NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

/**
 * Finish email confirmation server-side so httpOnly session cookies are set.
 */
export async function POST(req: NextRequest) {
  let body: { token_hash?: string; code?: string; type?: EmailOtpType }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const supabase = await createClient()

  if (typeof body.code === 'string' && body.code.trim()) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(body.code.trim())
    if (error || !data.session?.access_token || !data.user) {
      return NextResponse.json({ error: 'confirm_failed' }, { status: 401 })
    }
    return NextResponse.json({
      user: {
        id: data.user.id,
        email: data.user.email ?? null,
        is_anonymous: data.user.is_anonymous ?? false,
      },
      access_token: data.session.access_token,
    })
  }

  const tokenHash = typeof body.token_hash === 'string' ? body.token_hash.trim() : ''
  if (!tokenHash) {
    return NextResponse.json({ error: 'missing_confirmation' }, { status: 400 })
  }

  const otpType = body.type ?? 'signup'
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: otpType,
  })
  if (error || !data.session?.access_token || !data.user) {
    return NextResponse.json({ error: 'confirm_failed' }, { status: 401 })
  }

  return NextResponse.json({
    user: {
      id: data.user.id,
      email: data.user.email ?? null,
      is_anonymous: data.user.is_anonymous ?? false,
    },
    access_token: data.session.access_token,
  })
}