'use client'

import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { legacyAdminSectionRedirect } from '@/components/admin/admin-nav'
import { AdminOverviewHome } from '@/components/admin/sections/admin-overview-home'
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
      router.replace('/admin')
    }
  }, [router, searchParams])

  return <AdminOverviewHome />
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div style={{ ...ADMIN_PAGE_BG, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)' }}>Loading…</p>
        </div>
      }
    >
      <AdminHomeContent />
    </Suspense>
  )
}