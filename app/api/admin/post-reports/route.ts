import { NextRequest, NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

export async function GET(request: NextRequest) {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  const status = request.nextUrl.searchParams.get('status') || 'pending'
  const admin = getSupabaseAdmin()

  let q = admin
    .from('post_reports')
    .select(`
      id,
      post_id,
      reporter_id,
      reason,
      reason_note,
      status,
      created_at,
      posts:post_id ( id, text, status, song_title, artist_name, author_profile_id ),
      profiles:reporter_id ( username, display_name )
    `)
    .order('created_at', { ascending: false })
    .limit(100)

  if (status !== 'all') {
    q = q.eq('status', status)
  }

  const { data, error } = await q
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const rows = (data ?? []).map((row: any) => {
    const post = Array.isArray(row.posts) ? row.posts[0] : row.posts
    const reporter = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
    return {
      id: row.id,
      postId: row.post_id,
      reporterId: row.reporter_id,
      reason: row.reason,
      reasonNote: row.reason_note ?? null,
      status: row.status,
      createdAt: row.created_at,
      postText: post?.text ?? '',
      postStatus: post?.status ?? null,
      song: post?.song_title ?? null,
      artist: post?.artist_name ?? null,
      authorProfileId: post?.author_profile_id ?? null,
      reporterUsername: reporter?.username ?? null,
      reporterDisplayName: reporter?.display_name ?? null,
    }
  })

  let profileRows: typeof rows = []
  const { data: profData, error: profErr } = await admin
    .from('profile_reports')
    .select(`
      id,
      profile_id,
      reporter_id,
      reason,
      reason_note,
      created_at,
      profiles:profile_id ( username, display_name ),
      reporter:reporter_id ( username, display_name )
    `)
    .order('created_at', { ascending: false })
    .limit(50)

  if (!profErr && profData) {
    profileRows = profData.map((row: Record<string, unknown>) => {
      const subject = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
      const reporter = Array.isArray(row.reporter) ? row.reporter[0] : row.reporter
      const sub = subject as { username?: string; display_name?: string } | null
      const rep = reporter as { username?: string; display_name?: string } | null
      return {
        id: row.id as string,
        postId: '',
        reporterId: row.reporter_id as string,
        reason: row.reason as string,
        reasonNote: (row.reason_note as string | null) ?? null,
        status: 'pending' as const,
        createdAt: row.created_at as string,
        postText: sub?.username ? `Profile @${sub.username}` : 'Profile report',
        postStatus: 'profile',
        song: null,
        artist: null,
        authorProfileId: row.profile_id as string,
        reporterUsername: rep?.username ?? null,
        reporterDisplayName: rep?.display_name ?? null,
      }
    })
  }

  const merged = [...rows, ...profileRows].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )

  return NextResponse.json({ reports: merged.slice(0, 100) })
}

export async function PATCH(request: NextRequest) {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  const body = await request.json().catch(() => null)
  const id = body?.id as string | undefined
  const status = body?.status as string | undefined
  if (!id || !status || !['pending', 'reviewed', 'dismissed'].includes(status)) {
    return NextResponse.json({ error: 'id and status (pending|reviewed|dismissed) required' }, { status: 400 })
  }

  const admin = getSupabaseAdmin()
  const { error } = await admin
    .from('post_reports')
    .update({ status })
    .eq('id', id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
