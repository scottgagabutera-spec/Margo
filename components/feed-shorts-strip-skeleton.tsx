'use client'

import { MargoSectionHeader } from '@/components/margo-section-header'

export function FeedShortsStripSkeleton() {
  return (
    <section className="margo-feed-shorts-strip margo-feed-shorts-strip--skeleton" aria-busy="true" aria-label="Loading Shorts">
      <MargoSectionHeader title="Shorts" className="margo-feed-shorts-strip__head" />
      <div className="margo-feed-shorts-strip__row">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="margo-feed-shorts-strip__tile margo-feed-shorts-strip__tile--skeleton" aria-hidden />
        ))}
      </div>
    </section>
  )
}