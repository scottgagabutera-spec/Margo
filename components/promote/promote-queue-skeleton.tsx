'use client'

import { DEPTH_PAGE } from '@/lib/depth-page-brand'

/** Branded promote queue boot placeholder — two card outlines, stable layout. */
export function PromoteQueueSkeleton() {
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: DEPTH_PAGE.sectionGap }}
      aria-busy="true"
      aria-label="Loading promotion queue"
    >
      {[0, 1].map((i) => (
        <div
          key={i}
          style={{
            borderRadius: DEPTH_PAGE.radiusCard,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            padding: DEPTH_PAGE.padX,
            minHeight: 420,
          }}
        >
          <div style={{
            height: 14,
            width: '32%',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.06)',
            marginBottom: 12,
          }} />
          <div style={{
            height: 12,
            width: '48%',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.05)',
            marginBottom: 16,
          }} />
          <div style={{
            width: 280,
            height: 498,
            margin: '0 auto',
            borderRadius: 18,
            border: '1px solid var(--border-hi)',
            background: 'rgba(255,255,255,0.03)',
          }} />
        </div>
      ))}
    </div>
  )
}