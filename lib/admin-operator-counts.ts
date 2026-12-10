import { resolveAdminCountQuery } from '@/lib/admin/resolve-admin-count-query'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { nowMs } from '@/lib/perf-trace'

export const ADMIN_COUNTS_SCOPE = 'operator_snapshot' as const

export type AdminOperatorCounts = {
  scope: typeof ADMIN_COUNTS_SCOPE
  as_of: string
  pending_post_reports: number
  pending_profile_reports: number
  pending_reports_total: number
  pending_artist_applications: number
  posts_top_level_total: number
  posts_top_level_by_status: Record<string, number>
  posts_flagged_top_level: number
  songs_live: number
  artists_approved: number
  artists_needing_attention: number
  founding_enrolled: number
  founding_active: number
  signups_total: number
}

export type FetchAdminOperatorCountsResult =
  | { ok: true; data: AdminOperatorCounts; queryMs: Record<string, number> }
  | { ok: false; error: string }

async function aggregateTopLevelPostStatuses(
  admin: ReturnType<typeof getSupabaseAdmin>,
): Promise<{ byStatus: Record<string, number>; total: number; ms: number; error: string | null }> {
  const t0 = nowMs()
  const byStatus: Record<string, number> = {}
  const pageSize = 1000
  let from = 0
  let total = 0

  for (;;) {
    const { data, error } = await admin
      .from('posts')
      .select('status')
      .is('parent_post_id', null)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)

    if (error) {
      return { byStatus: {}, total: 0, ms: Math.round(nowMs() - t0), error: error.message }
    }
    const rows = data ?? []
    for (const row of rows) {
      const raw = row.status
      const key = typeof raw === 'string' && raw.length > 0 ? raw : 'unknown'
      byStatus[key] = (byStatus[key] ?? 0) + 1
      total += 1
    }
    if (rows.length < pageSize) break
    from += pageSize
    if (from > 20_000) break
  }

  return { byStatus, total, ms: Math.round(nowMs() - t0), error: null }
}

export async function fetchAdminOperatorCounts(): Promise<FetchAdminOperatorCountsResult> {
  const admin = getSupabaseAdmin()
  const asOf = new Date().toISOString()

  const runCount = async (
    label: string,
    build: () => PromiseLike<{ count: number | null; error: { message: string } | null }>,
  ) => {
    const t0 = nowMs()
    const res = await build()
    return { label, ms: Math.round(nowMs() - t0), count: res.count, error: res.error }
  }

  const pendingPostReportsP = runCount('pending_post_reports', () =>
    admin.from('post_reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  )
  const pendingProfileReportsP = runCount('pending_profile_reports', () =>
    admin.from('profile_reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
  )
  const pendingAppsP = runCount('pending_artist_applications', () =>
    admin.from('artist_applications').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  )
  const flaggedPostsP = runCount('posts_flagged_top_level', () =>
    admin
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .is('parent_post_id', null)
      .gt('flag_count', 0),
  )
  const liveSongsP = runCount('songs_live', () =>
    admin.from('songs').select('id', { count: 'exact', head: true }).eq('status', 'live'),
  )
  const approvedArtistsP = runCount('artists_approved', () =>
    admin.from('profiles').select('id', { count: 'exact', head: true }).eq('is_artist', true),
  )
  const artistsAttentionP = runCount('artists_needing_attention', () =>
    admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('is_artist', true)
      .in('artist_status', ['warned', 'frozen', 'removed']),
  )
  const foundingEnrolledP = runCount('founding_enrolled', () =>
    admin.from('founding_creators').select('id', { count: 'exact', head: true }),
  )
  const foundingActiveP = runCount('founding_active', () =>
    admin
      .from('founding_creators')
      .select('id', { count: 'exact', head: true })
      .in('status', ['active', 'sealed']),
  )
  const signupsTotalP = runCount('signups_total', () =>
    admin.from('profiles').select('id', { count: 'exact', head: true }),
  )
  const statusAggP = aggregateTopLevelPostStatuses(admin)

  const [
    pendingPostReportsRes,
    pendingProfileReportsRes,
    pendingAppsRes,
    flaggedPostsRes,
    liveSongsRes,
    approvedArtistsRes,
    artistsAttentionRes,
    foundingEnrolledRes,
    foundingActiveRes,
    signupsTotalRes,
    statusAggRes,
  ] = await Promise.all([
    pendingPostReportsP,
    pendingProfileReportsP,
    pendingAppsP,
    flaggedPostsP,
    liveSongsP,
    approvedArtistsP,
    artistsAttentionP,
    foundingEnrolledP,
    foundingActiveP,
    signupsTotalP,
    statusAggP,
  ])

  if (statusAggRes.error) {
    console.error('[admin/counts] posts_status_aggregate', statusAggRes.error)
  }

  const pendingPost = resolveAdminCountQuery('pending_post_reports', pendingPostReportsRes)
  const pendingProfile = resolveAdminCountQuery('pending_profile_reports', pendingProfileReportsRes)

  const queryMs: Record<string, number> = {
    pending_post_reports: pendingPostReportsRes.ms,
    pending_profile_reports: pendingProfileReportsRes.ms,
    pending_artist_applications: pendingAppsRes.ms,
    posts_flagged_top_level: flaggedPostsRes.ms,
    songs_live: liveSongsRes.ms,
    artists_approved: approvedArtistsRes.ms,
    artists_needing_attention: artistsAttentionRes.ms,
    founding_enrolled: foundingEnrolledRes.ms,
    founding_active: foundingActiveRes.ms,
    signups_total: signupsTotalRes.ms,
    posts_status_aggregate: statusAggRes.ms,
  }

  return {
    ok: true,
    data: {
      scope: ADMIN_COUNTS_SCOPE,
      as_of: asOf,
      pending_post_reports: pendingPost,
      pending_profile_reports: pendingProfile,
      pending_reports_total: pendingPost + pendingProfile,
      pending_artist_applications: resolveAdminCountQuery('pending_artist_applications', pendingAppsRes),
      posts_top_level_total: statusAggRes.error ? 0 : statusAggRes.total,
      posts_top_level_by_status: statusAggRes.error ? {} : statusAggRes.byStatus,
      posts_flagged_top_level: resolveAdminCountQuery('posts_flagged_top_level', flaggedPostsRes),
      songs_live: resolveAdminCountQuery('songs_live', liveSongsRes),
      artists_approved: resolveAdminCountQuery('artists_approved', approvedArtistsRes),
      artists_needing_attention: resolveAdminCountQuery('artists_needing_attention', artistsAttentionRes),
      founding_enrolled: resolveAdminCountQuery('founding_enrolled', foundingEnrolledRes),
      founding_active: resolveAdminCountQuery('founding_active', foundingActiveRes),
      signups_total: resolveAdminCountQuery('signups_total', signupsTotalRes),
    },
    queryMs,
  }
}