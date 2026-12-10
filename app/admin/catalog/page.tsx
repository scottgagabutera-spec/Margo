'use client'

import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'
import { useAdminCounts } from '@/components/admin/admin-counts-context'

const AdminCatalogSection = dynamic(
  () => import('@/components/admin/sections/admin-catalog-section').then((m) => m.AdminCatalogSection),
  { ssr: false },
)

export default function AdminCatalogPage() {
  const { counts } = useAdminCounts()
  const live = counts?.songs_live ?? 0

  return (
    <div>
      <AdminSectionHeader
        showBackOnMobile={false}
        title="Catalog"
        description={`${live} songs, read only. Studio uploads and metadata.`}
      />
      <AdminCatalogSection />
    </div>
  )
}