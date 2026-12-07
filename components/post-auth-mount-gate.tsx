'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useIdentity } from '@/hooks/useIdentity'
import {
  isWelcomeOnboardingExemptPath,
  needsOnboarding,
  welcomeOnboardingPath,
} from '@/lib/welcome-needs-onboarding'
import { loadWelcomeOnboardingContext } from '@/lib/resolve-post-auth-destination'
import { sanitizeAuthReturnPath } from '@/lib/auth-return'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

const FeedWelcomeGateCtx = createContext(false)

/** True while /feed is blocked on welcome onboarding check (body may show skeleton; chrome stays). */
export function useFeedWelcomeGatePending(): boolean {
  return useContext(FeedWelcomeGateCtx)
}

function feedPath(pathname: string | null): boolean {
  return (pathname || '').split('?')[0] === '/feed'
}

/**
 * Hold /feed welcome redirect decision without replacing global chrome with a route skeleton.
 */
export function PostAuthMountGate({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, loading: authLoading } = useAuthGate()
  const { identity, loading: identityLoading } = useIdentity()
  const onFeed = feedPath(pathname)
  const [feedReady, setFeedReady] = useState(!onFeed)

  useEffect(() => {
    if (!onFeed) {
      setFeedReady(true)
      return
    }
    if (authLoading || identityLoading) return
    if (!user?.id || user.is_anonymous) {
      setFeedReady(true)
      return
    }
    if (isWelcomeOnboardingExemptPath(pathname)) {
      setFeedReady(true)
      return
    }

    setFeedReady(false)
    let cancelled = false
    void (async () => {
      const profileCtx = await loadWelcomeOnboardingContext(user.id)
      if (cancelled) return
      if (profileCtx.profileReadStatus === 'error') {
        setFeedReady(true)
        return
      }
      let authUserCreatedAt: string | null = null
      try {
        const { data, error } = await supabase.auth.getUser()
        if (!error) authUserCreatedAt = data.user?.created_at ?? null
      } catch {
        setFeedReady(true)
        return
      }

      const returnTo = sanitizeAuthReturnPath(pathname) || '/feed'
      if (needsOnboarding({
        identity: identity ?? profileCtx.identity,
        settings: profileCtx.settings,
        profileReadOk: true,
        authUserCreatedAt,
        activity: profileCtx.activity,
      })) {
        router.replace(welcomeOnboardingPath(returnTo))
        return
      }
      setFeedReady(true)
    })()

    return () => {
      cancelled = true
    }
  }, [authLoading, identityLoading, user, identity, pathname, router, onFeed])

  const welcomePending = onFeed && user && !feedReady && !authLoading && !identityLoading

  return (
    <FeedWelcomeGateCtx.Provider value={!!welcomePending}>
      {children}
    </FeedWelcomeGateCtx.Provider>
  )
}