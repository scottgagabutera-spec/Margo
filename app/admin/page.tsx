'use client'

import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { legacyAdminSectionRedirect } from '@/components/admin/admin-nav'
import { AdminLauncherHome } from '@/components/admin/sections/admin-launcher-home'
import { AdminHomeSkeleton } from '@/components/admin/admin-skeletons'
import { ADMIN_PAGE_BG } from '@/components/admin/admin-shared'

function AdminHomeContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const section = searchParams.get('section')
    const dest = legacyAdminSectionRedirect(section)
    if (dest && dest !== '/admin') {
      router.replace(dest)
      return
    }
    if (section === 'overview') {
      router.replace('/admin/overview')
    }
  }, [router, searchParams])

  return <AdminLauncherHome />
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div style={{ ...ADMIN_PAGE_BG, padding: '24px 0' }}>
          <AdminHomeSkeleton />
        </div>
      }
    >
      <AdminHomeContent />
    </Suspense>
  )
}