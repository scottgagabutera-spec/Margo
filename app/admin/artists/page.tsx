'use client'

import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'

const ArtistApplicationsTab = dynamic(
  () => import('@/components/artist-applications-tab').then((m) => m.ArtistApplicationsTab),
  {
    loading: () => (
      <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.35)', padding: '24px 0' }}>
        Loading…
      </p>
    ),
  },
)

export default function AdminArtistsPage() {
  return (
    <div>
      <AdminSectionHeader
        showBackOnMobile={false}
        title="Artists"
        description="Review applications and moderate approved artists."
      />
      <ArtistApplicationsTab />
    </div>
  )
}