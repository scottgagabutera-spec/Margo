'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'

const ArtistApplicationsTab = dynamic(
  () => import('@/components/artist-applications-tab').then((m) => m.ArtistApplicationsTab),
  { ssr: false },
)

function ArtistsInner() {
  const params = useSearchParams()
  const filterRaw = params.get('filter') || 'pending'
  const sectionRaw = params.get('section') || 'applications'
  const initialFilter =
    filterRaw === 'approved' || filterRaw === 'rejected' || filterRaw === 'all'
      ? filterRaw
      : 'pending'
  const initialSection = sectionRaw === 'moderation' ? 'moderation' : 'applications'

  return (
    <ArtistApplicationsTab
      initialApplicationsFilter={initialFilter}
      initialSection={initialSection}
    />
  )
}

export default function AdminArtistsPage() {
  return (
    <Suspense fallback={null}>
      <ArtistsInner />
    </Suspense>
  )
}