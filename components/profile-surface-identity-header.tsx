'use client'

import type { ReactNode } from 'react'
import { MargoPortraitAvatar } from '@/components/margo-portrait-avatar'
import { ProfileIdentityBlock } from '@/components/profile-portrait-identity'
import type { ArtistStatus } from '@/components/artist-badge'

export function ProfileSurfaceIdentityHeader({
  displayName,
  username,
  avatarUrl,
  isPrivate,
  isArtist,
  artistStatus,
  isFoundingCreator,
  onAvatarClick,
  avatarBroken,
  onAvatarError,
  actionsSlot,
}: {
  displayName: string
  username: string
  avatarUrl: string | null
  isPrivate?: boolean
  isArtist?: boolean
  artistStatus?: ArtistStatus
  isFoundingCreator?: boolean
  onAvatarClick?: () => void
  avatarBroken?: boolean
  onAvatarError?: () => void
  /** Follow + message + share (signed in) or Follow only (signed out). */
  actionsSlot?: ReactNode
}) {
  const hasPhoto = !!avatarUrl?.trim() && !avatarBroken
  const initial = (displayName || username || '?').charAt(0).toUpperCase()

  const portraitNode = (
    <MargoPortraitAvatar
      size="profile"
      imageUrl={hasPhoto ? avatarUrl : null}
      onImageError={onAvatarError}
      fallbackInitial={initial}
      fallbackSeed={!hasPhoto ? username || displayName : null}
      separationRingColor="var(--bg)"
    />
  )

  return (
    <div className="margo-profile-surface-identity" data-testid="profile-surface-identity">
      <div className="margo-profile-surface-identity__avatar" data-testid="profile-portrait-photo">
        {hasPhoto && onAvatarClick ? (
          <button
            type="button"
            onClick={onAvatarClick}
            aria-label={`View ${displayName}'s photo`}
            className="margo-profile-hero__portrait-btn"
          >
            {portraitNode}
          </button>
        ) : (
          portraitNode
        )}
      </div>
      <div className="margo-profile-surface-identity__meta">
        <ProfileIdentityBlock
          displayName={displayName}
          username={username}
          isPrivate={isPrivate}
          isArtist={isArtist}
          artistStatus={artistStatus}
          isFoundingCreator={isFoundingCreator}
        />
        {actionsSlot ? (
          <div className="margo-profile-surface-identity__acts-row">{actionsSlot}</div>
        ) : null}
      </div>
    </div>
  )
}