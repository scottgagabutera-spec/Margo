'use client'

import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'

const AdminPostsSection = dynamic(
  () => import('@/components/admin/sections/admin-posts-section').then((m) => m.AdminPostsSection),
  {
    loading: () => (
      <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.35)', padding: '24px 0' }}>
        Loading…
      </p>
    ),
  },
)

export default function AdminPostsPage() {
  return (
    <div>
      <AdminSectionHeader
        showBackOnMobile={false}
        title="Posts"
        description="Feed and Discover posts. Click a row for full text, lyric backs, and hide or show. Hide removes a post from public feeds."
      />
      <AdminPostsSection />
    </div>
  )
}