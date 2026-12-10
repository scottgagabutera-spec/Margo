'use client'

import dynamic from 'next/dynamic'

const AdminFoundingSection = dynamic(
  () => import('@/components/admin/sections/admin-founding-section').then((m) => m.AdminFoundingSection),
  {
    loading: () => (
      <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.35)', padding: '24px 0' }}>
        Loading…
      </p>
    ),
  },
)

export default function AdminFoundingPage() {
  return <AdminFoundingSection />
}