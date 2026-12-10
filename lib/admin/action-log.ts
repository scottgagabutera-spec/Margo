/**
 * Structured admin action audit line for server logs (Vercel / hosting).
 * No DB table — intentional until an admin_audit migration is approved.
 */
export function logAdminAction(entry: {
  action: string
  adminUserId: string
  targetProfileId?: string
  targetUsername?: string
  dryRun?: boolean
  counts?: Record<string, number>
  outcome: 'preview' | 'success' | 'refused' | 'error'
  detail?: string
}): void {
  console.info('[margo-admin-action]', JSON.stringify({
    ...entry,
    at: new Date().toISOString(),
  }))
}