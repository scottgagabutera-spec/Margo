'use client'

import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'

const AdminCatalogSection = dynamic(
  () => import('@/components/admin/sections/admin-catalog-section').then((m) => m.AdminCatalogSection),
  {
    loading: () => (
      <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.35)', padding: '24px 0' }}>
        Loading…
      </p>
    ),
  },
)

export default function AdminCatalogPage() {
  return (
    <div>
      <AdminSectionHeader
        showBackOnMobile={false}
        title="Catalog"
        description="Read-only oversight of every Studio upload. Expand a row for owner IDs, audio link, and timestamps."
      />
      <AdminCatalogSection />
    </div>
  )
}