'use client'

import { Suspense, useCallback, useEffect, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AuthSheetCard } from '@/components/auth-sheet-frame'
import { AuthViewportKeyboardInset } from '@/components/auth-viewport'
import { stripAuthSecretsFromBrowserUrl } from '@/lib/auth-recovery-url'
import {
  CONFIRM_EMAIL_BUTTON,
  CONFIRM_EMAIL_BUSY,
  CONFIRM_EMAIL_READY_LINE,
  CONFIRM_EMAIL_TITLE,
  CONFIRM_NAVIGATING_LABEL,
  CONFIRM_GENERIC_FAIL,
  CONFIRM_LINK_BAD_LINE,
  CONFIRM_LINK_BAD_TITLE,
  CONFIRM_SEND_NEW_LINK,
  CONFIRM_SIGN_IN_LINK,
  PENDING_SIGNUP_EMAIL_KEY,
} from '@/lib/auth-email-confirm-copy'
import {
  resolveEmailConfirmPageState,
  type EmailConfirmPageState,
} from '@/lib/auth-email-confirm-page-state'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useIdentity } from '@/hooks/useIdentity'
import { completeAuthAfterProfileReady } from '@/lib/auth-welcome-redirect'
import { completeAuthNavigation } from '@/lib/auth-complete-navigation'
import { setBrowserAccessToken } from '@/lib/supabase/client'
import { TYPE, UI_FONT } from '@/lib/fonts'
import { AuthBrandedLoading } from '@/components/auth-branded-loading'
import { LoadingRing } from '@/components/loading-ring'
import '../../signin/auth-layout.css'

const ui = UI_FONT

function titleStyle() {
  return {
    fontFamily: ui,
    fontSize: TYPE.pageTitle,
    fontWeight: 600,
    color: 'var(--text)',
    margin: '0 0 12px',
    textAlign: 'center' as const,
  }
}

function bodyStyle() {
  return {
    fontFamily: ui,
    fontSize: TYPE.body,
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    margin: '0 0 20px',
    textAlign: 'center' as const,
  }
}

function primaryButtonStyle(enabled: boolean): CSSProperties {
  return {
    width: '100%',
    minHeight: '44px',
    borderRadius: '50px',
    border: 'none',
    background: 'var(--gold)',
    color: 'var(--text-on-gold, var(--bg))',
    fontFamily: ui,
    fontWeight: 600,
    fontSize: TYPE.meta,
    cursor: enabled ? 'pointer' : 'not-allowed',
    opacity: enabled ? 1 : 0.6,
  }
}

function ConfirmEmailInner() {
  const router = useRouter()
  const { rehydrate } = useAuthGate()
  const { waitUntilReady } = useIdentity()
  const [pageState, setPageState] = useState<EmailConfirmPageState | null>(null)
  const [busy, setBusy] = useState(false)
  const [navigating, setNavigating] = useState(false)
  const [confirmFailed, setConfirmFailed] = useState(false)
  const [resendBusy, setResendBusy] = useState(false)
  const [resendNote, setResendNote] = useState<string | null>(null)

  useEffect(() => {
    const state = resolveEmailConfirmPageState(window.location.search, window.location.hash)
    setPageState(state)
    stripAuthSecretsFromBrowserUrl()
  }, [])

  const confirm = useCallback(async () => {
    if (!pageState || pageState.kind !== 'ready' || busy || navigating) return
    setBusy(true)
    setConfirmFailed(false)
    try {
      const res = await fetch('/api/auth/confirm-email', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token_hash: pageState.tokenHash ?? undefined,
          code: pageState.pkceCode ?? undefined,
          type: pageState.otpType,
        }),
      })
      const body = await res.json().catch(() => ({})) as { access_token?: string; user?: { id: string } }
      if (!res.ok || !body.access_token) {
        setConfirmFailed(true)
        setPageState({ kind: 'invalid_link' })
        setBusy(false)
        return
      }
      setNavigating(true)
      setBrowserAccessToken(body.access_token)
      await rehydrate({ force: true })
      const row = await waitUntilReady()
      const dest = await completeAuthAfterProfileReady(body.user?.id, row, null, waitUntilReady)
      completeAuthNavigation(dest)
    } catch {
      setConfirmFailed(true)
      setPageState({ kind: 'invalid_link' })
      setBusy(false)
      setNavigating(false)
    }
  }, [pageState, busy, navigating, rehydrate, waitUntilReady])

  const sendNewLink = useCallback(async () => {
    if (resendBusy) return
    const stored =
      typeof window !== 'undefined' ? window.sessionStorage.getItem(PENDING_SIGNUP_EMAIL_KEY) : null
    if (!stored?.trim()) {
      router.push('/signin?mode=signup')
      return
    }
    setResendBusy(true)
    setResendNote(null)
    try {
      const { createClient } = await import('@/lib/supabase/client')
      const supabase = createClient()
      await supabase.auth.resend({
        type: 'signup',
        email: stored.trim(),
      })
      setResendNote('If this email can be confirmed, a new link is on its way.')
    } catch {
      setResendNote('Could not send a new link. Try again from Sign in.')
    } finally {
      setResendBusy(false)
    }
  }, [resendBusy, router])

  const showReady = pageState?.kind === 'ready' && !confirmFailed && !navigating
  const showBadLink = pageState?.kind === 'invalid_link' || pageState?.kind === 'url_error' || confirmFailed
  const showNavigating = navigating

  return (
    <div className="margo-auth-sheet-page">
      <AuthViewportKeyboardInset />
      <div className="margo-auth-sheet-page__scrim">
        <AuthSheetCard onClose={() => router.push('/signin')} aria-label="Confirm email">
          {showNavigating ? (
            <AuthBrandedLoading label={CONFIRM_NAVIGATING_LABEL} />
          ) : null}

          {showReady ? (
            <>
              <h1 style={titleStyle()}>{CONFIRM_EMAIL_TITLE}</h1>
              <p style={bodyStyle()}>{CONFIRM_EMAIL_READY_LINE}</p>
              <button
                type="button"
                disabled={busy || navigating}
                onClick={() => void confirm()}
                style={primaryButtonStyle(!busy && !navigating)}
              >
                {busy ? CONFIRM_EMAIL_BUSY : CONFIRM_EMAIL_BUTTON}
              </button>
            </>
          ) : null}

          {showBadLink ? (
            <>
              <h1 style={titleStyle()}>{CONFIRM_LINK_BAD_TITLE}</h1>
              <p style={bodyStyle()}>{CONFIRM_LINK_BAD_LINE}</p>
              {confirmFailed ? (
                <p style={{ ...bodyStyle(), marginBottom: '12px' }}>{CONFIRM_GENERIC_FAIL}</p>
              ) : null}
              <button
                type="button"
                disabled={resendBusy}
                onClick={() => void sendNewLink()}
                style={primaryButtonStyle(!resendBusy)}
              >
                {resendBusy ? 'Sending…' : CONFIRM_SEND_NEW_LINK}
              </button>
              {resendNote ? (
                <p role="status" style={{ ...bodyStyle(), marginTop: '14px', marginBottom: 0 }}>
                  {resendNote}
                </p>
              ) : null}
              <p style={{ margin: '16px 0 0', textAlign: 'center' }}>
                <Link href="/signin" style={{ fontFamily: ui, fontSize: TYPE.secondary, color: 'var(--gold)' }}>
                  {CONFIRM_SIGN_IN_LINK}
                </Link>
              </p>
            </>
          ) : null}

          {!pageState ? (
            <p style={bodyStyle()} aria-busy="true">
              Loading…
            </p>
          ) : null}
        </AuthSheetCard>
      </div>
    </div>
  )
}

function ConfirmEmailSuspenseFallback() {
  return (
    <div className="margo-auth-sheet-page">
      <div className="margo-auth-sheet-page__scrim">
        <div
          className="margo-auth-sheet-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '220px',
            background: 'var(--bg)',
          }}
        >
          <LoadingRing size={40} strokeWidth={2} state="spinning" color="var(--gold)" />
        </div>
      </div>
    </div>
  )
}

export default function ConfirmEmailPage() {
  return (
    <Suspense fallback={<ConfirmEmailSuspenseFallback />}>
      <ConfirmEmailInner />
    </Suspense>
  )
}