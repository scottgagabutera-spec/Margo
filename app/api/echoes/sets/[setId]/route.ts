import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { loadEchoSetAnswers, loadEchoSetAnswersPage } from '@/lib/echoes/load-active'

async function followingIds(userId: string): Promise<string[]> {
  const admin = getSupabaseAdmin()
  const { data } = await admin.from('follows').select('following_id').eq('follower_id', userId)
  return (data ?? []).map((r) => r.following_id as string)
}

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ setId: string }> },
) {
  const { setId } = await ctx.params
  const filterRaw = request.nextUrl.searchParams.get('filter')?.trim().toLowerCase()
  const filter = filterRaw === 'everyone' ? 'everyone' : 'following'

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const following = user ? await followingIds(user.id) : []
    const sortRaw = request.nextUrl.searchParams.get('sort')?.trim().toLowerCase()
    const sort =
      sortRaw === 'top' || sortRaw === 'following' || sortRaw === 'new' ? sortRaw : 'new'
    const cursor = request.nextUrl.searchParams.get('cursor')
    const limitRaw = Number(request.nextUrl.searchParams.get('limit'))
    const legacyBulk = !cursor && Number.isFinite(limitRaw) && limitRaw > 20

    if (legacyBulk) {
      const limit = Math.min(Math.max(limitRaw, 24), 480)
      const payload = await loadEchoSetAnswers(setId, user?.id ?? null, filter, following, limit)
      if (!payload) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 })
      }
      return NextResponse.json(payload)
    }

    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 20) : 20
    const payload = await loadEchoSetAnswersPage(setId, user?.id ?? null, filter, following, {
      sort,
      cursor,
      limit,
    })
    if (!payload) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' },
    })
  } catch (e) {
    console.error('[echoes/sets]', e)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
