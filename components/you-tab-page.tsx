'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useIdentity } from '@/hooks/useIdentity'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { buildSigninHref } from '@/lib/auth-return'
import { resolveAuthUiPhase } from '@/lib/auth-ui-phase'
import { ProfilePageSkeleton } from '@/components/margo-skeletons'
import { ProfileFlowRoot } from '@/components/profile-flow-root'
import ProfilePage from '@/app/profile/[username]/page'

/**
 * Static You tab body — mounted in the keepalive cache as soon as the
 * session is signed in, so the first You tap paints like Feed / Discover.
 * /profile/[username] stays the public profile URL.
 */
export function YouTabPage() {
  const router = useRouter()
  const { user, identity, loading: identityLoading } = useIdentity()
  const { loading: authLoading } = useAuthGate()
  const authPhase = resolveAuthUiPhase(authLoading, user)

  useEffect(() => {
    if (authPhase === 'unknown' || identityLoading) return
    if (authPhase === 'signed-out') router.replace(buildSigninHref('/you'))
  }, [authPhase, identityLoading, router])

  if (authPhase === 'unknown' || !identity?.username) {
    return (
      <main style={{ minHeight: '100vh', background: 'var(--bg)' }}>
        <div style={{
          padding: 'calc(var(--nav-height, 72px) + 24px) 20px var(--margo-page-padding-bottom)',
        }}>
          <ProfilePageSkeleton />
        </div>
      </main>
    )
  }

  return (
    <ProfileFlowRoot>
      <ProfilePage username={identity.username} />
    </ProfileFlowRoot>
  )
}
