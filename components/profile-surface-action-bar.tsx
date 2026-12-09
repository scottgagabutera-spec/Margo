'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { MargoFollowButton } from '@/components/margo-follow-button'
import { ProfileMessagesIcon } from '@/components/icons/profile-messages-icon'
import { ShareTrayIcon, StudioIcon } from '@/components/icons'
import { CheckIcon } from '@/components/icons'
import { formatUnreadBadgeCount } from '@/lib/unread-badge-format'

type Props = {
  isOwnProfile: boolean
  signedOut: boolean
  showStudio: boolean
  followLabel: string
  followAccepted: boolean
  followBusy: boolean
  profileId: string
  signInReturnTo?: string
  onFollow: () => void
  socialReady: boolean
  messageHref?: string
  messageDisabled?: boolean
  messageTitle?: string
  messageUnreadCount?: number
  onShare: () => void
  shareBusy?: boolean
  /** Follow rendered beside the profile name instead. */
  hideFollow?: boolean
}

function IconAction({
  href,
  label,
  onClick,
  disabled,
  title,
  children,
  badge,
}: {
  href?: string
  label: string
  onClick?: () => void
  disabled?: boolean
  title?: string
  children: ReactNode
  badge?: number
}) {
  const className = 'margo-profile-surface-action margo-profile-surface-action--icon'
  const inner = (
    <>
      {children}
          {badge && badge > 0 ? (
        <span className="margo-signal-badge margo-profile-hero-action__badge" aria-hidden>
          {formatUnreadBadgeCount(badge)}
        </span>
      ) : null}
    </>
  )
  if (href && !disabled) {
    return (
      <Link href={href} className={className} aria-label={label} title={title}>
        {inner}
      </Link>
    )
  }
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      {inner}
    </button>
  )
}

export function ProfileSurfaceActionBar(props: Props) {
  const {
    isOwnProfile,
    signedOut,
    showStudio,
    followLabel,
    followAccepted,
    followBusy,
    profileId,
    signInReturnTo,
    onFollow,
    socialReady,
    messageHref,
    messageDisabled,
    messageTitle,
    messageUnreadCount,
    onShare,
    shareBusy,
    hideFollow,
  } = props

  const isFollowing = followAccepted || followLabel === 'Following'
  const isRequested = followLabel === 'Requested'

  return (
    <div className="margo-profile-action-row margo-profile-surface-action-row" data-testid="profile-surface-actions">
      {!isOwnProfile && !hideFollow ? (
        <MargoFollowButton
          profileId={profileId}
          signInReturnTo={signInReturnTo}
          onToggle={onFollow}
          following={signedOut ? false : isFollowing}
          label={signedOut ? 'Follow' : followLabel}
          busy={followBusy}
          disabled={!socialReady || followBusy || isRequested}
          className={[
            'margo-profile-surface-action',
            'margo-profile-surface-action--follow',
            isRequested ? 'margo-profile-surface-action--muted' : '',
          ].filter(Boolean).join(' ')}
          leadingIcon={
            isFollowing && !isRequested ? <CheckIcon size={16} color="currentColor" /> : undefined
          }
        />
      ) : null}

      {isOwnProfile ? (
        <>
          <Link
            href="/profile/edit"
            className="margo-profile-surface-action margo-profile-surface-action--outline"
          >
            Edit profile
          </Link>
          {showStudio ? (
            <Link
              href="/studio"
              className="margo-profile-surface-action margo-profile-surface-action--gold"
            >
              <StudioIcon size={18} color="var(--text-on-gold)" />
              Studio
            </Link>
          ) : null}
        </>
      ) : null}

      {signedOut && !isOwnProfile ? null : (
        <>
          <IconAction
            href={isOwnProfile ? '/messages' : messageHref}
            label="Message"
            disabled={!isOwnProfile && (!socialReady || messageDisabled)}
            title={messageTitle}
            badge={messageUnreadCount}
          >
            <ProfileMessagesIcon size={20} color="var(--text)" />
          </IconAction>

          <IconAction label="Share profile" onClick={onShare} disabled={shareBusy}>
            <ShareTrayIcon size={20} color="var(--text)" />
          </IconAction>
        </>
      )}
    </div>
  )
}