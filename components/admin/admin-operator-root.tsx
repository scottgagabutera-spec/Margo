'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useAdminShellGateVerified } from '@/components/admin-shell-gate'
import { AdminChrome } from '@/components/admin/admin-chrome'
import { AdminLoginForm } from '@/components/admin/admin-login-form'
import { AdminCountsProvider } from '@/components/admin/admin-counts-context'
import { AdminOverviewProvider, useAdminOverview } from '@/components/admin/admin-overview-provider'
import { ADMIN_PAGE_BG } from '@/components/admin/admin-shared'
import { signOutBrowser } from '@/lib/supabase/client'

function AdminOperatorInner({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuthGate()
  const serverAdminVerified = useAdminShellGateVerified()
  const router = useRouter()
  const { setOverviewFromLogin } = useAdminOverview()

  const [sessionChecked, setSessionChecked] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/admin/session', { credentials: 'include' })
        if (!cancelled) setIsAdmin(res.ok)
      } catch {
        if (!cancelled) setIsAdmin(false)
      } finally {
        if (!cancelled) setSessionChecked(true)
      }
    })()
    return () => { cancelled = true }
  }, [authLoading])

  useEffect(() => {
    if (authLoading || !sessionChecked || isAdmin || serverAdminVerified) return
    const signedIn = !!user?.id && !user.is_anonymous
    router.replace(signedIn ? '/feed' : '/signin')
  }, [authLoading, sessionChecked, isAdmin, serverAdminVerified, user?.id, user?.is_anonymous, router])

  const handleSignOut = async () => {
    await signOutBrowser()
    setIsAdmin(false)
    setSessionChecked(true)
    setOverviewFromLogin(null)
  }

  if (authLoading || !sessionChecked) {
    return (
      <div style={{ ...ADMIN_PAGE_BG, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)' }}>Loading…</p>
      </div>
    )
  }

  if (!isAdmin) {
    if (!serverAdminVerified) {
      return (
        <div style={{ ...ADMIN_PAGE_BG, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)' }}>Redirecting…</p>
        </div>
      )
    }
    return (
      <AdminLoginForm
        onSuccess={(overview) => {
          setIsAdmin(true)
          setSessionChecked(true)
          setOverviewFromLogin(overview)
        }}
      />
    )
  }

  if (!serverAdminVerified) {
    return (
      <div style={{ ...ADMIN_PAGE_BG, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)' }}>Verifying…</p>
      </div>
    )
  }

  return <AdminChrome onSignOut={() => void handleSignOut()}>{children}</AdminChrome>
}

export function AdminOperatorRoot({ children }: { children: ReactNode }) {
  return (
    <AdminCountsProvider>
      <AdminOverviewProvider>
        <AdminOperatorInner>{children}</AdminOperatorInner>
      </AdminOverviewProvider>
    </AdminCountsProvider>
  )
}