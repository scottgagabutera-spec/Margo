'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'
import { useAdminCounts } from '@/components/admin/admin-counts-context'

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
  const { counts, invalidateCounts } = useAdminCounts()
  const pending = counts?.pending_reports_total ?? 0

  return (
    <div>
      <AdminSectionHeader
        title="Reports"
        description={pending > 0 ? `${pending} to review. Post and profile reports, pending.` : 'Post and profile reports.'}
        showBackOnMobile={false}
      />
      <PostReportsTab initialFilter={initialFilter} onActionDone={invalidateCounts} />
    </div>
  )
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={null}>
      <ReportsInner />
    </Suspense>
  )
}