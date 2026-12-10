export type FoundingRosterStatusFilter = 'all' | 'active' | 'ended'

export function parseFoundingRosterStatusFilter(raw: string | null | undefined): FoundingRosterStatusFilter {
  if (raw === 'active' || raw === 'ended') return raw
  return 'all'
}

/** Matches admin Founding roster chips (Active includes sealed). */
export function foundingRowMatchesStatusFilter(
  status: string,
  filter: FoundingRosterStatusFilter,
): boolean {
  if (filter === 'all') return true
  if (filter === 'ended') return status === 'ended'
  return status === 'active' || status === 'sealed'
}