/** Stable founding_creator_events key suffix from an ISO timestamp (per enrollment cycle). */
export function foundingCycleEventKey(
  prefix: 'program_ended' | 'reactivated',
  isoTimestamp: string,
): string {
  const safe = isoTimestamp.trim().replace(/[:.]/g, '-')
  return `${prefix}_${safe}`
}