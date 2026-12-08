import type { SupabaseClient } from '@supabase/supabase-js'

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000

/**
 * ONLY entitlement check future billing and ads code may use.
 * True when free_paid_services is on and the creator is active, or sealed with a
 * qualifying lyric post in the last 90 days.
 */
export async function hasFreePaidServices(
  admin: SupabaseClient,
  profileId: string,
): Promise<boolean> {
  const { data: row, error } = await admin
    .from('founding_creators')
    .select('status, free_paid_services')
    .eq('profile_id', profileId)
    .maybeSingle()

  if (error || !row?.free_paid_services) return false
  if (row.status === 'active') return true
  if (row.status !== 'sealed') return false

  const { data: post } = await admin
    .from('posts')
    .select('created_at')
    .eq('author_profile_id', profileId)
    .eq('status', 'active')
    .is('parent_post_id', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!post?.created_at) return false
  return Date.now() - new Date(post.created_at).getTime() <= NINETY_DAYS_MS
}