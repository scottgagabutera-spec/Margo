'use client'

import dynamic from 'next/dynamic'

const AdminFoundingSection = dynamic(
  () => import('@/components/admin/sections/admin-founding-section').then((m) => m.AdminFoundingSection),
  { ssr: false },
)

export default function AdminFoundingPage() {
  return <AdminFoundingSection />
}