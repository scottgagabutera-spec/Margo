'use client'

import { useState, useEffect, useMemo } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { SignInLink } from '@/components/signin-link'
import { useIdentity } from '@/hooks/useIdentity'
import { useThread } from '@/hooks/useThread'
import { useConversationScroll } from '@/hooks/useConversationScroll'
import { KeyboardSafeCtaBar } from '@/components/keyboard-safe-cta-bar'
import { useKeyboardSafeChrome } from '@/hooks/useVisualViewport'
import { MargoConversationLayout } from '@/components/margo-conversation-layout'
import { MargoConversationHeader } from '@/components/margo-conversation-header'
import { MomentMessageCard } from '@/components/moment-message-card'
import { parseMomentMessageBody } from '@/lib/moment/message-format'
import { signedOutGateBenefitStyle, signedOutGateSignInStyle } from '@/lib/signed-out-gate-styles'
import { isPartnerUuid } from '@/lib/messages/partner-key'
import { TYPE, UI_FONT } from '@/lib/fonts'
import { threadDayKey, threadDayLabel } from '@/lib/messages/thread-day-label'

const font = 'var(--font-lora), serif'
const uiFont = UI_FONT

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function ThreadMessageBody({ body, mine }: { body: string; mine: boolean }) {
  const moment = parseMomentMessageBody(body)
  if (moment) {
    return <MomentMessageCard moment={moment} mine={mine} embedded />
  }

  const parts = body.split(/(https?:\/\/[^\s]+)/g)
  const linkStyle = {
    color: mine ? 'var(--bg)' : 'var(--gold)',
    textDecoration: 'underline' as const,
  }
  return (
    <p style={{
      fontFamily: font, fontSize: '0.82rem', margin: 0, lineHeight: 1.4,
      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>
      {parts.map((part, i) => {
        if (!/^https?:\/\//.test(part)) return <span key={i}>{part}</span>
        const path = part.startsWith('https://trymargo.com')
          ? (part.slice('https://trymargo.com'.length) || '/')
          : part.includes('/m/')
            ? part.replace(/^https?:\/\/[^/]+/, '')
            : null
        if (path) return <Link key={i} href={path} style={linkStyle}>Open on Margo</Link>
        return <a key={i} href={part} style={linkStyle} rel="noopener noreferrer">Link</a>
      })}
    </p>
  )
}

export default function ThreadPage() {
  const params = useParams<{ username: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const focusMessageId = searchParams.get('mid')?.trim() || null
  const partnerKey = params.username
  const { user } = useIdentity()
  const { partner, messages, loading, loadError, canSend, blockedReason, eligibilityReady, sending, sendMessage } = useThread(partnerKey)
  const [draft, setDraft] = useState('')
  const [isMobile, setIsMobile] = useState(false)
  const compactTopChrome = isMobile

  const { keyboardOpen } = useKeyboardSafeChrome(true, { publishCssVars: !isMobile })

  const threadReady = !!partner && !loading && !loadError
  const composerReady = threadReady && eligibilityReady
  const {
    scrollRef,
    handleScroll,
    scrollToLatestAfterSend,
    isNearBottomRef,
    midPriorityRef,
    programmaticScrollRef,
  } = useConversationScroll({
    ready: threadReady,
    loading,
    messagesLength: messages.length,
    keyboardOpen,
    shellOwnsViewport: isMobile,
    focusMessageId,
  })

  const threadViewportScroll = useMemo(() => {
    if (!isMobile) return null
    return {
      scrollRef,
      isNearBottomRef,
      midPriorityRef,
      programmaticScrollRef,
      focusMessageId,
    }
  }, [isMobile, focusMessageId, scrollRef, isNearBottomRef, midPriorityRef, programmaticScrollRef])

  const isSignedIn = !!user && !user.isAnonymous

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const prevBody = document.body.style.overflow
    const prevHtml = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    if (window.scrollY !== 0) window.scrollTo(0, 0)
    return () => {
      document.body.style.overflow = prevBody
      document.documentElement.style.overflow = prevHtml
    }
  }, [])

  useEffect(() => {
    if (!partner || !isPartnerUuid(partnerKey)) return
    if (partner.username && partner.username !== partnerKey) {
      router.replace(`/messages/${partner.username}`)
    }
  }, [partner, partnerKey, router])

  const handleSend = async () => {
    if (!draft.trim()) return
    const body = draft
    setDraft('')
    await sendMessage(body)
    scrollToLatestAfterSend()
  }

  if (!isSignedIn) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={signedOutGateBenefitStyle}>
            Message people who resonate with your lines.
          </p>
          <SignInLink style={signedOutGateSignInStyle} returnTo="/messages">
            Sign in
          </SignInLink>
        </div>
      </div>
    )
  }

  const composer = composerReady ? (
    <KeyboardSafeCtaBar
      keyboardOpen={keyboardOpen}
      solidBackground
      contentMaxWidth={560}
      threadShellComposer={isMobile}
    >
      {!canSend ? (
        <p style={{ fontFamily: uiFont, fontSize: TYPE.secondary, color: 'var(--text-secondary)', textAlign: 'center', margin: 0, lineHeight: 1.45 }}>
          {blockedReason || (partner ? `${partner.displayName} is not accepting messages right now.` : '')}
        </p>
      ) : (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
          <Link
            href={partner?.username ? `/lyric-back?returnTo=${encodeURIComponent(`/messages/${partner.username}`)}` : '/lyric-back'}
            aria-label="Share a lyric moment"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid var(--gold-border)',
              background: 'var(--gold-faint)',
              textDecoration: 'none',
              color: 'var(--gold)',
              fontFamily: uiFont,
              fontSize: '1rem',
              fontWeight: 700,
            }}
          >
            &ldquo;
          </Link>
          <input
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleSend() } }}
            placeholder={partner ? `Message ${partner.displayName.split(' ')[0]}` : 'Message'}
            aria-label="Message text"
            className="margo-message-compose"
            style={{
              flex: 1, height: '40px', padding: '0 14px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '20px', color: 'var(--text)', fontFamily: uiFont,
              fontSize: TYPE.secondary, outline: 'none', boxSizing: 'border-box',
            }}
          />
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={!draft.trim() || sending}
            aria-label="Send"
            style={{
              width: '40px', height: '40px', borderRadius: '50%', flexShrink: 0,
              background: 'var(--gold)', border: 'none', cursor: draft.trim() ? 'pointer' : 'default',
              opacity: draft.trim() ? 1 : 0.5,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
              <path d="M3 10l14-7-5 14-2-6-7-1Z" stroke="var(--bg)" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      )}
    </KeyboardSafeCtaBar>
  ) : null

  return (
    <MargoConversationLayout
      compactTopChrome={compactTopChrome}
      anchorMessagesToBottom={messages.length > 0 && messages.length <= 3}
      threadViewportScroll={threadViewportScroll}
      scrollRef={scrollRef}
      onScroll={handleScroll}
      header={
        <MargoConversationHeader
          displayName={partner?.displayName}
          username={partner?.username}
          avatarUrl={partner?.avatarUrl ?? null}
          compactTop={compactTopChrome}
        />
      }
      composer={composer}
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            {[0, 1, 2].map(i => (
              <div key={i} style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--gold)', opacity: 0.5 }} />
            ))}
          </div>
        </div>
      ) : loadError ? (
        <p style={{
          fontFamily: font, fontStyle: 'normal', fontSize: '0.82rem',
          color: 'var(--text-secondary)', textAlign: 'center', padding: '48px 16px',
        }}>
          {loadError}
        </p>
      ) : messages.length === 0 ? (
        <div data-margo-thread-empty aria-hidden style={{ flex: '1 1 auto', minHeight: '24px' }} />
      ) : (
        (() => {
          let lastDay = ''
          return messages.flatMap((m) => {
            const mine = m.senderId === user.id
            const dayKey = threadDayKey(m.createdAt)
            const nodes = []
            if (dayKey && dayKey !== lastDay) {
              lastDay = dayKey
              nodes.push(
                <p
                  key={`day-${dayKey}-${m.id}`}
                  style={{
                    fontFamily: uiFont,
                    fontSize: TYPE.meta,
                    color: 'var(--text-muted)',
                    textAlign: 'center',
                    margin: '8px 0 4px',
                  }}
                >
                  {threadDayLabel(m.createdAt)}
                </p>,
              )
            }
            nodes.push(
              <div
                key={m.id}
                data-message-id={m.id}
                style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}
              >
                <div style={{
                  maxWidth: '82%', padding: '10px 14px', borderRadius: '16px',
                  background: mine ? 'var(--gold)' : 'var(--surface-2)',
                  color: mine ? 'var(--bg)' : 'var(--text)',
                }}>
                  <ThreadMessageBody body={m.body} mine={mine} />
                  <p style={{
                    fontFamily: font, fontSize: '0.55rem', margin: '4px 0 0',
                    color: mine ? 'rgba(11,11,11,0.55)' : 'var(--text-muted)',
                  }}>{timeLabel(m.createdAt)}</p>
                </div>
              </div>,
            )
            return nodes
          })
        })()
      )}
    </MargoConversationLayout>
  )
}
