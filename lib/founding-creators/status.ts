export type FoundingCreatorProgramStatus = 'active' | 'sealed' | 'lapsed' | 'ended'

type ProgressForStatus = {
  weeks_completed: number
  required_weeks: number
  term_ended: boolean
}

/** Cron-only transition from `active`; other statuses are left unchanged. */
export function computeNextFoundingCreatorStatus(
  currentStatus: string,
  prog: ProgressForStatus,
): string {
  if (currentStatus === 'ended') return 'ended'
  if (currentStatus !== 'active') return currentStatus
  if (prog.weeks_completed >= prog.required_weeks) return 'sealed'
  if (prog.term_ended && prog.weeks_completed < prog.required_weeks) return 'lapsed'
  return 'active'
}

/** Public badge follows program row via DB trigger when status is active or sealed. */
export function foundingCreatorPublicBadgeVisible(status: string): boolean {
  return status === 'active' || status === 'sealed'
}