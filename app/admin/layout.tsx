import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AdminOperatorRoot } from '@/components/admin/admin-operator-root'
import { AdminShellGateProvider } from '@/components/admin-shell-gate'
import { getServerAdminVerified } from '@/lib/admin-page-gate'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: { absolute: 'Internal' },
  robots: { index: false, follow: false },
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const serverAdminVerified = await getServerAdminVerified()
  if (!serverAdminVerified) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    redirect(user ? '/feed' : '/signin')
  }
  return (
    <AdminShellGateProvider serverAdminVerified={serverAdminVerified}>
      <AdminOperatorRoot>{children}</AdminOperatorRoot>
    </AdminShellGateProvider>
  )
}
