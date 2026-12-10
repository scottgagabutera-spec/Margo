'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'
import { useAdminCounts } from '@/components/admin/admin-counts-context'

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
  const { counts, invalidateCounts } = useAdminCounts()
  const pending = counts?.pending_artist_applications ?? 0
  const approved = counts?.artists_approved ?? 0

  return (
    <div>
      <AdminSectionHeader
        title="Artists"
        description={`${pending} application${pending === 1 ? '' : 's'}, ${approved} approved.`}
        showBackOnMobile={false}
      />
      <ArtistApplicationsTab
        initialApplicationsFilter={initialFilter}
        initialSection={initialSection}
        onActionDone={invalidateCounts}
      />
    </div>
  )
}

export default function AdminArtistsPage() {
  return (
    <Suspense fallback={null}>
      <ArtistsInner />
    </Suspense>
  )
}