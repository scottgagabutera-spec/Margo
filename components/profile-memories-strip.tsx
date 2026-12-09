'use client'

import { ProfileMemoryAddTile, ProfileMemoryMoreTile, ProfileMemoryTile } from '@/components/profile-memory-tile'
import { ProfileSurfaceSectionTitle } from '@/components/profile-surface-section-title'
import type { MemoryPublic } from '@/lib/memory/types'

export function ProfileMemoriesStrip({
  memories,
  isOwnProfile,
  loading,
}: {
  memories: MemoryPublic[]
  isOwnProfile: boolean
  loading?: boolean
}) {
  if (!isOwnProfile && memories.length === 0 && !loading) return null

  const maxVisible = 12
  const row = memories.slice(0, maxVisible)
  const showMore = memories.length > maxVisible
  const ownerEmpty = isOwnProfile && memories.length === 0
  const moreHref = isOwnProfile
    ? '/you?tab=memories'
    : (memories[0]?.ownerUsername ? `/profile/${memories[0].ownerUsername}?tab=memories` : '/feed?tab=memories')

  return (
    <div className="margo-profile-memories-strip margo-profile-memories-strip--reserve">
      <div className="margo-profile-memories-strip__head">
        <ProfileSurfaceSectionTitle>Memories</ProfileSurfaceSectionTitle>
      </div>
      <div className="margo-profile-memories-strip__row">
        {loading && row.length === 0 ? (
          <>
            {isOwnProfile ? (
              <div className="margo-profile-memory-tile margo-profile-memory-tile--skeleton" aria-hidden />
            ) : null}
            {[0, 1, 2].map((i) => (
              <div key={i} className="margo-profile-memory-tile margo-profile-memory-tile--skeleton" aria-hidden />
            ))}
          </>
        ) : (
          <>
            {isOwnProfile ? <ProfileMemoryAddTile labeled={ownerEmpty} compactStrip={ownerEmpty} /> : null}
            {row.map((m, i) => (
              <ProfileMemoryTile key={m.id} memory={m} priority={i < 6} />
            ))}
            {showMore ? <ProfileMemoryMoreTile href={moreHref} label="More" /> : null}
          </>
        )}
      </div>
    </div>
  )
}
