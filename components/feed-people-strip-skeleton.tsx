'use client'

import { MargoSectionHeader } from '@/components/margo-section-header'

export function FeedPeopleStripSkeleton() {
  return (
    <div
      className="margo-feed-people-strip margo-feed-people-strip--skeleton margo-pressable-surface"
      aria-busy="true"
      aria-label="Loading suggestions"
    >
      <MargoSectionHeader title="Who to follow" className="margo-feed-people-strip__head" />
      <div className="margo-feed-people-strip__row margo-feed-people-strip__row--skeleton">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="margo-feed-people-strip__cell">
            <span
              className="margo-feed-people-strip__portrait margo-skeleton-shimmer"
              aria-hidden
            />
            <span
              className="margo-feed-people-strip__handle margo-skeleton-shimmer"
              aria-hidden
            />
          </div>
        ))}
      </div>
    </div>
  )
}