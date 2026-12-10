import { exportTotalDurationSec } from '@/lib/moment-export/video/export-frame-timing'

/**
 * Estimated promote MP4 duration from snippet bounds (intro + snippet + outro holds).
 */
export function promoteVideoDurationSecFromSnippet(
  snippetStartSec: number | null | undefined,
  snippetEndSec: number | null | undefined,
): number | null {
  if (snippetStartSec == null || snippetEndSec == null) return null
  const audio = snippetEndSec - snippetStartSec
  if (!Number.isFinite(audio) || audio <= 0) return null
  return exportTotalDurationSec(audio)
}