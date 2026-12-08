'use client'

import { MargoSectionHeader } from '@/components/margo-section-header'

export function FeedMemoriesRowSkeleton() {
  return (
    <div className="margo-feed-memories-row" aria-busy="true" aria-label="Loading memories">
      <MargoSectionHeader title="Memories" className="margo-feed-memories-row__head" />
      <div className="margo-feed-memories-row__scroller margo-feed-memories-row__scroller--skeleton">
        {[0, 1, 2].map((i) => (
          <div key={i} className="margo-feed-memory-row-tile margo-feed-memory-row-tile--skeleton" aria-hidden />
        ))}
      </div>
    </div>
  )
}