import { createClient } from '@/lib/supabase/client'

export type FollowListKind = 'followers' | 'following'

export interface FollowListPerson {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  isArtist: boolean
  isPrivate?: boolean
}

export type FollowListResult =
  | {
      ok: true
      kind: FollowListKind
      username: string
      displayName: string
      listsPrivate: boolean
      isOwner: boolean
      total: number
      items: FollowListPerson[]
      searchAvailable: boolean
    }
  | {
      ok: false
      error: 'not_found' | 'private_profile' | 'lists_private' | 'invalid_kind' | string
      username?: string
      displayName?: string
    }

const FOLLOW_PAGE_SIZE = 30

export function isFollowListRpcSearchUnsupported(message: string): boolean {
  return /p_search|list_profile_follows|42883|does not exist|schema cache/i.test(message)
}

async function callFollowRpc(
  username: string,
  kind: FollowListKind,
  limit: number,
  offset: number,
  search: string | null,
  includeSearch: boolean,
) {
  const supabase = createClient()
  const args: Record<string, unknown> = {
    p_username: username,
    p_kind: kind,
    p_limit: limit,
    p_offset: offset,
  }
  if (includeSearch) args.p_search = search
  return supabase.rpc('list_profile_follows', args)
}

export async function fetchProfileFollowList(
  username: string,
  kind: FollowListKind,
  opts?: { search?: string; limit?: number; offset?: number },
): Promise<FollowListResult> {
  const limit = opts?.limit ?? FOLLOW_PAGE_SIZE
  const offset = opts?.offset ?? 0
  const search = opts?.search?.trim() || null

  let searchAvailable = true
  let res = await callFollowRpc(username, kind, limit, offset, search, true)

  if (res.error && isFollowListRpcSearchUnsupported(res.error.message)) {
    searchAvailable = false
    res = await callFollowRpc(username, kind, limit, offset, null, false)
  }

  if (res.error || !res.data || typeof res.data !== 'object') {
    return { ok: false, error: res.error?.message || 'unavailable' }
  }

  const row = res.data as FollowListResult & { searchAvailable?: boolean }
  if (!row.ok) return row
  return {
    ...row,
    items: Array.isArray(row.items) ? row.items : [],
    searchAvailable,
  }
}