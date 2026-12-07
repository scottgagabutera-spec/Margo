'use client'

import { AppLayoutLoadingSkeleton } from '@/components/margo-skeletons'

/** Branded hold state during auth handoff (confirm, sign out, full navigation). */
export function AuthBrandedLoading({ label = 'Setting up your account' }: { label?: string }) {
  return <AppLayoutLoadingSkeleton surface="auth" label={label} />
}