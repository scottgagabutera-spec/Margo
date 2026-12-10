'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'

const PostReportsTab = dynamic(
  () => import('@/components/post-reports-tab').then((m) => m.PostReportsTab),
  { ssr: false },
)

function ReportsInner() {
  const params = useSearchParams()
  const filterParam = params.get('filter') || 'pending'
  const initialFilter =
    filterParam === 'reviewed' || filterParam === 'dismissed' || filterParam === 'all'
      ? filterParam
      : 'pending'

  return <PostReportsTab initialFilter={initialFilter} />
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={null}>
      <ReportsInner />
    </Suspense>
  )
}