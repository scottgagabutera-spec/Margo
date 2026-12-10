'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'

const AdminPostsSection = dynamic(
  () => import('@/components/admin/sections/admin-posts-section').then((m) => m.AdminPostsSection),
  { ssr: false },
)

function PostsPageInner() {
  const params = useSearchParams()
  const filter = params.get('filter') || 'active'

  return <AdminPostsSection initialFilter={filter} />
}

export default function AdminPostsPage() {
  return (
    <Suspense fallback={null}>
      <PostsPageInner />
    </Suspense>
  )
}