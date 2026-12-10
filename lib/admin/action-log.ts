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
  /** Counts and optional dry-run detail (e.g. follow_edges_detail). */
  counts?: Record<string, unknown>
  outcome: 'preview' | 'success' | 'refused' | 'error'
  detail?: string
  failedStep?: string
}): void {
  console.info('[margo-admin-action]', JSON.stringify({
    ...entry,
    at: new Date().toISOString(),
  }))
}