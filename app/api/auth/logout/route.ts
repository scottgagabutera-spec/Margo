import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { OPERATOR_SESSION_COOKIE } from '@/lib/operator-session-cookie'
import { supabaseCookieOptions } from '@/lib/supabase/cookie-options'

/** Auth core — clear httpOnly session cookies. */
export async function POST() {
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut()
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  const res = NextResponse.json({ ok: true })
  res.cookies.set(OPERATOR_SESSION_COOKIE, '0', { ...supabaseCookieOptions, maxAge: 0 })
  return res
}
