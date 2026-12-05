import { NextRequest, NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

type AdminReportRow = {
  id: string
  kind: 'post' | 'profile'
  postId: string
  reporterId: string
  reason: string
  reasonNote: string | null
  status: 'pending' | 'reviewed' | 'dismissed'
  createdAt: string
  postText: string
  postStatus: string | null
  song: string | null
  artist: string | null
  authorProfileId: string | null
  reporterUsername: string | null
  reporterDisplayName: string | null
}

function profileStatusToAdmin(raw: string | null | undefined): 'pending' | 'reviewed' | 'dismissed' {
  if (raw === 'reviewed' || raw === 'dismissed') return raw
  return 'pending'
}

function adminStatusToProfile(status: string): 'open' | 'reviewed' | 'dismissed' {
  if (status === 'reviewed' || status === 'dismissed') return status
  return 'open'
}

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

  const rows: AdminReportRow[] = (data ?? []).map((row: any) => {
    const post = Array.isArray(row.posts) ? row.posts[0] : row.posts
    const reporter = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
    return {
      id: row.id,
      kind: 'post',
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

  let profileRows: AdminReportRow[] = []
  const profSel = await admin
    .from('profile_reports')
    .select(`
      id,
      target_user_id,
      reporter_id,
      reason,
      note,
      status,
      created_at,
      profiles:target_user_id ( username, display_name ),
      reporter:reporter_id ( username, display_name )
    `)
    .order('created_at', { ascending: false })
    .limit(50)

  if (!profSel.error && profSel.data) {
    profileRows = profSel.data.map((row: Record<string, unknown>) => {
      const subject = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
      const reporter = Array.isArray(row.reporter) ? row.reporter[0] : row.reporter
      const sub = subject as { username?: string; display_name?: string } | null
      const rep = reporter as { username?: string; display_name?: string } | null
      const adminStatus = profileStatusToAdmin(row.status as string | undefined)
      return {
        id: row.id as string,
        kind: 'profile' as const,
        postId: '',
        reporterId: row.reporter_id as string,
        reason: row.reason as string,
        reasonNote: (row.note as string | null) ?? null,
        status: adminStatus,
        createdAt: row.created_at as string,
        postText: sub?.username ? `Profile @${sub.username}` : 'Profile report',
        postStatus: 'profile',
        song: null,
        artist: null,
        authorProfileId: row.target_user_id as string,
        reporterUsername: rep?.username ?? null,
        reporterDisplayName: rep?.display_name ?? null,
      }
    })
    if (status !== 'all') {
      profileRows = profileRows.filter((r) => r.status === status)
    }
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
  const kind = body?.kind as 'post' | 'profile' | undefined
  const status = body?.status as string | undefined
  if (!id || !status || !['pending', 'reviewed', 'dismissed'].includes(status)) {
    return NextResponse.json({ error: 'id and status (pending|reviewed|dismissed) required' }, { status: 400 })
  }

  const admin = getSupabaseAdmin()
  const tryProfile = kind === 'profile'

  if (!tryProfile) {
    const { data, error } = await admin.from('post_reports').update({ status }).eq('id', id).select('id')
    if (!error && data && data.length > 0) {
      return NextResponse.json({ ok: true, kind: 'post' })
    }
    if (error && kind === 'post') {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  }

  const profilePatch: Record<string, unknown> = { status: adminStatusToProfile(status) }
  if (status === 'reviewed' || status === 'dismissed') {
    profilePatch.reviewed_at = new Date().toISOString()
  }
  const profRes = await admin.from('profile_reports').update(profilePatch).eq('id', id).select('id')
  if (profRes.error) {
    const missingStatus = /status|42703|column/i.test(profRes.error.message)
    if (missingStatus && status !== 'pending') {
      const fallback = await admin.from('profile_reports').update({ reviewed_at: profilePatch.reviewed_at }).eq('id', id).select('id')
      if (!fallback.error && fallback.data?.length) return NextResponse.json({ ok: true, kind: 'profile', statusStored: false })
    }
    return NextResponse.json({ error: profRes.error.message }, { status: 500 })
  }
  if (!profRes.data?.length) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true, kind: 'profile' })
}