'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import type { EmailOtpType } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import { AuthSheetCard } from '@/components/auth-sheet-frame'
import { AuthViewportKeyboardInset } from '@/components/auth-viewport'
import { classifyRecoveryUrlError, classifyVerifyOtpError, recoveryUrlErrorMessage, recoveryVerifyErrorMessage } from '@/lib/auth-recovery-errors'
import { mergeAuthCallbackParams, stripAuthSecretsFromBrowserUrl } from '@/lib/auth-recovery-url'
import { parseEmailConfirmCallback } from '@/lib/auth-email-confirm'
import { createRecoveryClient } from '@/lib/supabase/recovery-client'
import { TYPE, UI_FONT } from '@/lib/fonts'
import '../../signin/auth-layout.css'

const ui = UI_FONT

function ConfirmEmailInner() {
  const router = useRouter()
  const [tokenHash, setTokenHash] = useState<string | null>(null)
  const [otpType, setOtpType] = useState<EmailOtpType>('signup')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const params = mergeAuthCallbackParams(window.location.search, window.location.hash)
    if (params.error || params.error_code) {
      const kind = classifyRecoveryUrlError(params.error, params.error_code, params.error_description)
      setError(recoveryUrlErrorMessage(kind))
      setReady(true)
      stripAuthSecretsFromBrowserUrl()
      return
    }
    const parsed = parseEmailConfirmCallback(window.location.search, window.location.hash)
    stripAuthSecretsFromBrowserUrl()
    if (!parsed.tokenHash) {
      setError('This confirmation link is missing a token. Open the latest email from Margo or resend confirmation from Sign in.')
      setReady(true)
      return
    }
    setTokenHash(parsed.tokenHash)
    if (parsed.otpType) setOtpType(parsed.otpType)
    setReady(true)
  }, [])

  const confirm = useCallback(async () => {
    if (!tokenHash || busy) return
    setBusy(true)
    setError(null)
    try {
      const supabase = createRecoveryClient()
      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: otpType,
      })
      if (verifyError) {
        setError(recoveryVerifyErrorMessage(classifyVerifyOtpError(verifyError)))
        return
      }
      router.replace('/signin?confirmed=1')
    } catch {
      setError('Could not confirm. Try again or resend from Sign in.')
    } finally {
      setBusy(false)
    }
  }, [tokenHash, otpType, busy, router])

  return (
    <div className="margo-auth-sheet-page">
      <AuthViewportKeyboardInset />
      <div className="margo-auth-sheet-page__scrim">
        <AuthSheetCard onClose={() => router.push('/signin')} aria-label="Confirm email">
          <h1 style={{
            fontFamily: ui,
            fontSize: TYPE.pageTitle,
            fontWeight: 600,
            color: 'var(--text)',
            margin: '0 0 12px',
          }}>
            Confirm your email
          </h1>
          <p style={{
            fontFamily: ui,
            fontSize: TYPE.body,
            color: 'var(--text-secondary)',
            lineHeight: 1.5,
            margin: '0 0 20px',
          }}>
            Tap the button below to finish confirming your account. Link scanners cannot confirm for you.
          </p>
          {error && (
            <p role="alert" style={{
              fontFamily: ui,
              fontSize: TYPE.secondary,
              color: 'var(--text-secondary)',
              margin: '0 0 16px',
            }}>
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={!ready || !tokenHash || busy}
            onClick={() => void confirm()}
            style={{
              width: '100%',
              minHeight: '44px',
              borderRadius: '50px',
              border: 'none',
              background: 'var(--gold)',
              color: 'var(--text-on-gold, var(--bg))',
              fontFamily: ui,
              fontWeight: 600,
              fontSize: TYPE.meta,
              cursor: tokenHash && !busy ? 'pointer' : 'not-allowed',
              opacity: tokenHash ? 1 : 0.6,
            }}
          >
            {busy ? 'Confirming…' : 'Confirm my email'}
          </button>
          <p style={{ margin: '16px 0 0', textAlign: 'center' }}>
            <Link href="/signin" style={{ fontFamily: ui, fontSize: TYPE.secondary, color: 'var(--gold)' }}>
              Back to sign in
            </Link>
          </p>
        </AuthSheetCard>
      </div>
    </div>
  )
}

export default function ConfirmEmailPage() {
  return (
    <Suspense fallback={<div className="margo-auth-sheet-page" style={{ background: 'var(--bg)' }} />}>
      <ConfirmEmailInner />
    </Suspense>
  )
}