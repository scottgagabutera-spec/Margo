'use client'

import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'

const PostReportsTab = dynamic(
  () => import('@/components/post-reports-tab').then((m) => m.PostReportsTab),
  {
    loading: () => (
      <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.35)', padding: '24px 0' }}>
        Loading…
      </p>
    ),
  },
)

export default function AdminReportsPage() {
  return (
    <div>
      <AdminSectionHeader
        showBackOnMobile={false}
        title="Reports"
        description="User-filed post and profile reports."
      />
      <PostReportsTab />
    </div>
  )
}