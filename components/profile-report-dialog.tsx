'use client'

import { ReportDialog, type ReportTarget } from '@/components/report-dialog'

/** @deprecated Use ReportDialog directly. */
export function ProfileReportDialog({
  open,
  onOpenChange,
  profileId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  profileId: string
}) {
  const target: ReportTarget = { kind: 'profile', profileId }
  return <ReportDialog open={open} onOpenChange={onOpenChange} target={open ? target : null} />
}