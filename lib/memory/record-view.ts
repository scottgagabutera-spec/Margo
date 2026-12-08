import { getSupabaseAdmin } from '@/lib/supabase-admin'

export async function recordMemoryView(input: {
  memoryId: string
  ownerProfileId: string
  viewerProfileId: string | null
  viewerSessionId: string | null
}): Promise<{ counted: boolean; viewCount: number }> {
  if (input.viewerProfileId && input.viewerProfileId === input.ownerProfileId) {
    return { counted: false, viewCount: await readViewCount(input.memoryId) }
  }

  const admin = getSupabaseAdmin()
  const row =
    input.viewerProfileId != null
      ? { memory_id: input.memoryId, viewer_profile_id: input.viewerProfileId, viewer_session_id: null }
      : input.viewerSessionId
        ? { memory_id: input.memoryId, viewer_profile_id: null, viewer_session_id: input.viewerSessionId }
        : null

  if (!row) {
    return { counted: false, viewCount: await readViewCount(input.memoryId) }
  }

  const { error } = await admin.from('memory_views').insert(row as Record<string, unknown>)
  if (error && error.code !== '23505') {
    throw error
  }

  return { counted: !error, viewCount: await readViewCount(input.memoryId) }
}

async function readViewCount(memoryId: string): Promise<number> {
  const admin = getSupabaseAdmin()
  const { data } = await admin.from('memories').select('view_count').eq('id', memoryId).maybeSingle()
  return (data?.view_count as number | undefined) ?? 0
}