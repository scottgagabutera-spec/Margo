'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'
import { useAdminCounts } from '@/components/admin/admin-counts-context'

const AdminPostsSection = dynamic(
  () => import('@/components/admin/sections/admin-posts-section').then((m) => m.AdminPostsSection),
  { ssr: false },
)

function PostsPageInner() {
  const params = useSearchParams()
  const filter = params.get('filter') || 'active'
  const { counts } = useAdminCounts()
  const byStatus = counts?.posts_top_level_by_status ?? {}
  const activeN = byStatus.active ?? 0
  const hiddenN = byStatus.hidden ?? 0

  return (
    <div>
      <AdminSectionHeader
        title="Posts"
        description={`${activeN} active, ${hiddenN} hidden. Feed and Discover posts.`}
        showBackOnMobile={false}
      />
      <AdminPostsSection initialFilter={filter} />
    </div>
  )
}

export default function AdminPostsPage() {
  return (
    <Suspense fallback={null}>
      <PostsPageInner />
    </Suspense>
  )
}