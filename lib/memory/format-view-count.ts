import { formatCount } from '@/lib/format-count'

/** @deprecated Use formatCount — kept for memory view call sites. */
export function formatMemoryViewCount(count: number): string {
  return formatCount(count)
}