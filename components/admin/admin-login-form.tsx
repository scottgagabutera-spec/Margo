'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { SIGN_IN_NEUTRAL_MESSAGE } from '@/lib/auth-login-errors'
import { setBrowserAccessToken, signOutBrowser } from '@/lib/supabase/client'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { adminFetch, ADMIN_PAGE_BG, adminStyles as S } from '@/components/admin/admin-shared'
import {
  parseOverviewPayload,
  type OverviewData,
} from '@/components/admin/admin-overview-types'

export function AdminLoginForm({
  onSuccess,
}: {
  onSuccess: (overview: OverviewData | null) => void
}) {
  const { rehydrate } = useAuthGate()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg =
          typeof body?.error === 'string' && body.error.trim()
            ? body.error.trim()
            : SIGN_IN_NEUTRAL_MESSAGE
        setError(msg)
        return
      }

      if (body.access_token) {
        setBrowserAccessToken(body.access_token)
      }
      await rehydrate()

      const sessionRes = await adminFetch('/api/admin/session?overview=1&signupsByDay=0')
      if (!sessionRes.ok) {
        await signOutBrowser()
        setError(SIGN_IN_NEUTRAL_MESSAGE)
        return
      }
      const sessionBody = await sessionRes.json().catch(() => ({}))
      const overview = parseOverviewPayload(sessionBody?.overview)

      router.refresh()
      onSuccess(overview)
    } catch {
      setError(SIGN_IN_NEUTRAL_MESSAGE)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ ...ADMIN_PAGE_BG, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: '360px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.6rem', color: 'var(--gold)', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '8px' }}>Internal</p>
          <h1 style={{ fontFamily: 'var(--font-lora), serif', fontSize: '1.5rem', color: 'var(--text)', fontWeight: 400 }}>Platform</h1>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={S.label}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              style={S.input}
            />
          </div>
          <div>
            <label style={S.label}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              style={S.input}
            />
          </div>
          {error ? (
            <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: '#ff6060' }}>
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void handleLogin()}
            disabled={loading}
            style={{ ...S.btn, width: '100%', padding: '14px', opacity: loading ? 0.6 : 1 }}
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
          <div style={{ marginTop: '16px', textAlign: 'center' }}>
            <Link
              href="/forgot-password"
              style={{
                fontFamily: 'var(--font-lora), serif',
                fontSize: '0.72rem',
                color: 'var(--gold)',
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              Forgot password?
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}