'use client'

import dynamic from 'next/dynamic'

const AdminCatalogSection = dynamic(
  () => import('@/components/admin/sections/admin-catalog-section').then((m) => m.AdminCatalogSection),
  { ssr: false },
)

export default function AdminCatalogPage() {
  return <AdminCatalogSection />
}