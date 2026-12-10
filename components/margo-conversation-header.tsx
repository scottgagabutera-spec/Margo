'use client'

import Link from 'next/link'
import { ArrowLeftIcon } from '@/components/icons'
import { MargoPortraitAvatar } from '@/components/margo-portrait-avatar'
import { isMargoBrandUsername } from '@/lib/margo-brand-account'
import { LIST_ROW_TYPE, UI_FONT } from '@/lib/fonts'

export interface MargoConversationHeaderProps {
  displayName?: string
  username?: string
  avatarUrl?: string | null
  /** When true, pad for safe-area only (mobile thread — no global nav). */
  compactTop?: boolean
}

const touch = 'var(--margo-touch-min)'

/**
 * Message thread header — back + partner identity (avatar left, name stack).
 */
export function MargoConversationHeader({
  displayName,
  username,
  avatarUrl,
  compactTop = false,
}: MargoConversationHeaderProps) {
  const profileHref = username ? `/profile/${username}` : undefined
  const name = displayName?.trim() || username || ''
  const brandMark = username ? isMargoBrandUsername(username) : false
  const initial = (name || '?').trim().slice(0, 1).toUpperCase()

  return (
    <header
      style={{
        flexShrink: 0,
        position: 'relative',
        background: 'var(--bg)',
        borderBottom: '1px solid var(--border)',
        paddingTop: compactTop
          ? 'max(8px, env(safe-area-inset-top, 0px))'
          : '8px',
        paddingLeft: '8px',
        paddingRight: '8px',
        paddingBottom: '8px',
        display: 'grid',
        gridTemplateColumns: `${touch} 1fr ${touch}`,
        alignItems: 'center',
        gap: '8px',
        minHeight: touch,
      }}
    >
      <Link
        href="/messages"
        aria-label="Back to Messages"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: touch,
          height: touch,
          textDecoration: 'none',
          color: 'var(--text)',
          boxSizing: 'border-box',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <ArrowLeftIcon size={20} color="currentColor" />
      </Link>

      {profileHref && name ? (
        <Link
          href={profileHref}
          data-margo-thread-header-identity
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: '10px',
            minWidth: 0,
            textDecoration: 'none',
            color: 'inherit',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <MargoPortraitAvatar
            size="chatHeader"
            imageUrl={avatarUrl}
            fallbackInitial={initial}
            fallbackSeed={!avatarUrl && username && !brandMark ? username : null}
            brandMark={brandMark}
            separationRingColor="var(--bg)"
            style={{ flexShrink: 0 }}
          />
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1px' }}>
            <p
              style={{
                fontFamily: UI_FONT,
                fontSize: LIST_ROW_TYPE.name,
                fontWeight: 600,
                color: 'var(--text)',
                margin: 0,
                maxWidth: '100%',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                lineHeight: 1.2,
                textAlign: 'left',
              }}
            >
              {name}
            </p>
            {username ? (
              <p
                style={{
                  fontFamily: UI_FONT,
                  fontSize: LIST_ROW_TYPE.preview,
                  color: 'var(--text-muted)',
                  margin: 0,
                  maxWidth: '100%',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  lineHeight: 1.2,
                  textAlign: 'left',
                }}
              >
                @{username}
              </p>
            ) : null}
          </div>
        </Link>
      ) : (
        <div aria-hidden />
      )}

      <div aria-hidden style={{ width: touch, height: touch }} />
    </header>
  )
}