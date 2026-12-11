import { NextResponse } from 'next/server'
import { getPromoteAdmin } from '@/lib/promote/admin-client'
import { requirePromoteSession } from '@/lib/promote/api-auth'
import { getValidTikTokAccessToken } from '@/lib/promote/connections'
import { fetchTikTokCreatorInfo } from '@/lib/promote/tiktok-creator-info'
import { isTikTokPromoteAppAudited } from '@/lib/promote/tiktok-privacy'

export const runtime = 'nodejs'

export async function GET() {
  const session = await requirePromoteSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = getPromoteAdmin()
  if (!admin) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const { data: connection, error: connErr } = await admin
    .from('artist_social_connections')
    .select('*')
    .eq('profile_id', session.userId)
    .eq('platform', 'tiktok')
    .maybeSingle()

  if (connErr || !connection || connection.status !== 'connected') {
    return NextResponse.json(
      { error: 'Connect TikTok in Settings before publishing.' },
      { status: 400 },
    )
  }

  try {
    const accessToken = await getValidTikTokAccessToken(admin, connection)
    const info = await fetchTikTokCreatorInfo(accessToken)
    return NextResponse.json({
      creatorNickname: info.creatorNickname,
      creatorUsername: info.creatorUsername,
      creatorAvatarUrl: info.creatorAvatarUrl,
      privacyLevelOptions: info.privacyLevelOptions,
      commentDisabled: info.commentDisabled,
      duetDisabled: info.duetDisabled,
      stitchDisabled: info.stitchDisabled,
      maxVideoPostDurationSec: info.maxVideoPostDurationSec,
      promoteAppAudited: isTikTokPromoteAppAudited(),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not load TikTok creator info'
    console.error('[promote/tiktok/creator-info]', err)
    return NextResponse.json({ error: message }, { status: 502 })
  }
}