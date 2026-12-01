'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useIdentity } from '@/hooks/useIdentity'
import { createClient } from '@/lib/supabase/client'
import {
  isWelcomeOnboardingExemptPath,
  needsOnboarding,
  welcomeOnboardingPath,
} from '@/lib/welcome-needs-onboarding'
import { loadWelcomeOnboardingContext } from '@/lib/resolve-post-auth-destination'
import { sanitizeAuthReturnPath } from '@/lib/auth-return'

const supabase = createClient()

/**
 * On load, send signed-in members who still need welcome onboarding to /welcome.
 * Retries on later navigations in the same tab (no browser storage one-shot).
 * Fail open on profile read errors. Never runs on exempt auth/legal/welcome paths.
 */
export function WelcomeOnboardingEnforcer() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, loading: authLoading } = useAuthGate()
  const { identity, loading: identityLoading } = useIdentity()
  const lastEnforcedPathRef = useRef<string | null>(null)

  useEffect(() => {
    if (authLoading || identityLoading) return
    if (!user?.id || user.is_anonymous) return
    if (isWelcomeOnboardingExemptPath(pathname)) return
    const pathKey = pathname?.split('?')[0] ?? ''
    if (lastEnforcedPathRef.current === pathKey) return
    lastEnforcedPathRef.current = pathKey

    void (async () => {
      if (identityLoading) return

      const profileCtx = await loadWelcomeOnboardingContext(user.id)
      if (profileCtx.profileReadStatus === 'error') return
      let authUserCreatedAt: string | null = null
      try {
        const { data, error } = await supabase.auth.getUser()
        if (!error) authUserCreatedAt = data.user?.created_at ?? null
      } catch {
        return
      }

      const returnTo = sanitizeAuthReturnPath(
        `${pathname}${typeof window !== 'undefined' ? window.location.search : ''}`,
      ) || '/feed'

      if (profileCtx.isAdminOperator) return

      if (!needsOnboarding({
        identity: identity ?? profileCtx.identity,
        settings: profileCtx.settings,
        profileReadOk: profileCtx.profileReadStatus === 'ok',
        authUserCreatedAt,
        activity: profileCtx.activity,
        isAdminOperator: profileCtx.isAdminOperator,
      })) {
        return
      }

      router.replace(welcomeOnboardingPath(returnTo))
    })()
  }, [authLoading, identityLoading, user, identity, pathname, router, identityLoading])

  return null
}
