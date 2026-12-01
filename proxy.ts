import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseCookieOptions } from '@/lib/supabase/cookie-options'
import { userNeedsTermsAcceptance } from '@/lib/legal/consent'
import { isConsentEnforcementExemptPath } from '@/lib/legal/consent-paths'
import { sanitizeAuthReturnPath } from '@/lib/auth-return'
import { resolveAdminAppProxyGate } from '@/lib/admin-proxy-gate'
import { profileIsAdminByUserId } from '@/lib/admin-profile-check'
import { resolveProxyOperator } from '@/lib/resolve-proxy-operator'
import {
  ADMIN_OPERATOR_HOME,
  shouldProxyRedirectAdminFromConsumerPage,
} from '@/lib/admin-operator-routes'
import { isAdminAppPath } from '@/lib/admin-path'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: supabaseCookieOptions,
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          )
        },
      },
    }
  )

  // Refresh the httpOnly session cookie when present.
  // Do not run code between createServerClient and getUser().
  const { data: { user } } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  if (isAdminAppPath(pathname)) {
    const isOperator = user ? await profileIsAdminByUserId(user.id) : false
    const adminGate = resolveAdminAppProxyGate(pathname, !!user, isOperator)
    if (adminGate.action === 'redirect') {
      const url = request.nextUrl.clone()
      url.pathname = adminGate.destination
      url.search = ''
      return NextResponse.redirect(url)
    }
  }

  if (user && shouldProxyRedirectAdminFromConsumerPage(pathname)) {
    const isOperator = await resolveProxyOperator(request, user.id)
    if (isOperator) {
      const url = request.nextUrl.clone()
      url.pathname = ADMIN_OPERATOR_HOME
      url.search = ''
      return NextResponse.redirect(url)
    }
  }

  if (user && userNeedsTermsAcceptance(user) && !isConsentEnforcementExemptPath(pathname)) {
    const url = request.nextUrl.clone()
    const existingReturn = request.nextUrl.searchParams.get('returnTo')
    url.pathname = '/signin'
    url.search = ''
    url.searchParams.set('step', 'terms')
    const from = pathname === '/signin'
      ? existingReturn
      : `${pathname}${request.nextUrl.search}`
    const safeFrom = sanitizeAuthReturnPath(from)
    if (safeFrom) {
      url.searchParams.set('returnTo', safeFrom)
    }
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - common image extensions
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
