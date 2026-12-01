import type { SupabaseClient } from '@supabase/supabase-js'
import {
  getValidTikTokAccessToken,
  getValidYouTubeAccessToken,
} from '@/lib/promote/connections'
import type { PromotePlatform } from '@/lib/promote/types'
import { isPromoteAccessTokenStale } from '@/lib/promote/connection-access-token-stale'

const LIVE_OAUTH_PLATFORMS = new Set<PromotePlatform>(['youtube', 'tiktok'])

type OAuthConnectionRow = {
  id: string
  profile_id: string
  platform: PromotePlatform
  status: string
  access_token_enc: string
  refresh_token_enc: string | null
  token_expires_at: string | null
  external_account_id?: string | null
  external_username?: string | null
  scopes?: string[] | null
  connected_at?: string
  last_publish_at?: string | null
  last_error?: string | null
}

const CONNECTION_SELECT =
  'id, profile_id, platform, status, access_token_enc, refresh_token_enc, token_expires_at, external_account_id, external_username, scopes, connected_at, last_publish_at, last_error'

/** One refresh per connection id per runtime — avoids TikTok refresh-token rotation races. */
const refreshInFlight = new Map<string, Promise<void>>()

function toTokenRow(row: OAuthConnectionRow) {
  return {
    ...row,
    external_account_id: row.external_account_id ?? null,
    external_username: row.external_username ?? null,
    scopes: row.scopes ?? null,
    connected_at: row.connected_at ?? new Date(0).toISOString(),
    last_publish_at: row.last_publish_at ?? null,
    last_error: row.last_error ?? null,
  }
}

async function refreshStaleConnection(admin: SupabaseClient, connectionId: string): Promise<void> {
  const { data: fresh, error } = await admin
    .from('artist_social_connections')
    .select(CONNECTION_SELECT)
    .eq('id', connectionId)
    .maybeSingle()

  if (error || !fresh) return
  const row = fresh as OAuthConnectionRow
  if (row.status !== 'connected') return
  if (!LIVE_OAUTH_PLATFORMS.has(row.platform)) return
  if (!isPromoteAccessTokenStale(row.token_expires_at)) return

  const tokenRow = toTokenRow(row)
  if (row.platform === 'youtube') {
    await getValidYouTubeAccessToken(admin, tokenRow)
    return
  }
  await getValidTikTokAccessToken(admin, tokenRow)
}

/**
 * Refresh OAuth access tokens before publish/UI when stale.
 * Updates artist_social_connections via getValid* helpers on success or failure.
 */
export async function reconcilePromoteConnectionTokens(
  admin: SupabaseClient,
  row: OAuthConnectionRow,
): Promise<void> {
  if (row.status !== 'connected') return
  if (!LIVE_OAUTH_PLATFORMS.has(row.platform)) return
  if (!isPromoteAccessTokenStale(row.token_expires_at)) return

  const inFlight = refreshInFlight.get(row.id)
  if (inFlight) {
    await inFlight
    return
  }

  const work = refreshStaleConnection(admin, row.id).finally(() => {
    refreshInFlight.delete(row.id)
  })
  refreshInFlight.set(row.id, work)
  await work
}

export async function reconcilePromoteConnectionsForProfile(
  admin: SupabaseClient,
  profileId: string,
): Promise<void> {
  const { data, error } = await admin
    .from('artist_social_connections')
    .select(CONNECTION_SELECT)
    .eq('profile_id', profileId)

  if (error || !data?.length) return

  for (const row of data as OAuthConnectionRow[]) {
    try {
      await reconcilePromoteConnectionTokens(admin, row)
    } catch {
      /* getValid* already persisted last_error / status (e.g. invalid_grant → expired) */
    }
  }
}