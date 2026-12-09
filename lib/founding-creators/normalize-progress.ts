export type FoundingCreatorProgressView = {
  weeks_completed: number
  required_weeks: number
  percent: number
  program_week: number
  term_weeks: number
  posted_this_week: boolean
}

function readInt(row: Record<string, unknown>, snake: string, camel: string): number | undefined {
  const v = row[snake] ?? row[camel]
  if (typeof v === 'number' && Number.isFinite(v)) return Math.trunc(v)
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    if (Number.isFinite(n)) return Math.trunc(n)
  }
  return undefined
}

function readBool(row: Record<string, unknown>, snake: string, camel: string): boolean | undefined {
  const v = row[snake] ?? row[camel]
  if (typeof v === 'boolean') return v
  return undefined
}

/** Map PostgREST composite / RPC payloads to the progress card shape. */
export function normalizeFoundingCreatorProgress(raw: unknown): FoundingCreatorProgressView | null {
  if (raw == null) return null
  const row = (Array.isArray(raw) ? raw[0] : raw) as unknown
  if (!row || typeof row !== 'object') return null
  const r = row as Record<string, unknown>

  const weeks_completed = readInt(r, 'weeks_completed', 'weeksCompleted')
  const required_weeks = readInt(r, 'required_weeks', 'requiredWeeks')
  const percent = readInt(r, 'percent', 'percent')
  const program_week = readInt(r, 'program_week', 'programWeek')
  const term_weeks = readInt(r, 'term_weeks', 'termWeeks')
  const posted_this_week = readBool(r, 'posted_this_week', 'postedThisWeek')

  if (
    weeks_completed === undefined
    || required_weeks === undefined
    || percent === undefined
    || program_week === undefined
    || term_weeks === undefined
    || posted_this_week === undefined
  ) {
    return null
  }

  return {
    weeks_completed,
    required_weeks,
    percent,
    program_week,
    term_weeks,
    posted_this_week,
  }
}