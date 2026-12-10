import { NextRequest, NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { logAdminAction } from '@/lib/admin/action-log'
import {
  executeTestAccountCommsReset,
  previewTestAccountCommsReset,
  TestAccountResetRefusedError,
  TestAccountResetStepError,
} from '@/lib/admin/test-account-reset'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

function parseProfileId(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null
}

/**
 * POST — dry-run or execute supervised test account comms + founding reset.
 * Body: { profileId, dryRun?: boolean, confirmUsername?: string }
 */
export async function POST(request: NextRequest) {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  const body = await request.json().catch(() => null)
  const profileId = parseProfileId(body?.profileId)
  if (!profileId) {
    return NextResponse.json({ error: 'profileId required' }, { status: 400 })
  }

  const explicitDryRun = body?.dryRun === true
  const confirmUsername =
    typeof body?.confirmUsername === 'string' ? body.confirmUsername.trim().replace(/^@/, '') : ''

  const admin = getSupabaseAdmin()

  const { data: profile, error: profileErr } = await admin
    .from('profiles')
    .select('id, username')
    .eq('id', profileId)
    .maybeSingle()

  if (profileErr) {
    console.error('[admin/test-account-reset] profile', profileErr.message)
    return NextResponse.json({ error: profileErr.message }, { status: 500 })
  }
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  try {
    if (explicitDryRun) {
      const counts = await previewTestAccountCommsReset(admin, profile.id)
      logAdminAction({
        action: 'test_account_reset',
        adminUserId: gate.userId,
        targetProfileId: profile.id,
        targetUsername: profile.username,
        dryRun: true,
        counts,
        outcome: 'preview',
      })
      return NextResponse.json({
        ok: true,
        dryRun: true,
        username: profile.username,
        profileId: profile.id,
        counts,
      })
    }

    if (!confirmUsername) {
      return NextResponse.json(
        { error: 'Run dryRun first, then pass confirmUsername to execute' },
        { status: 400 },
      )
    }

    if (confirmUsername !== profile.username) {
      logAdminAction({
        action: 'test_account_reset',
        adminUserId: gate.userId,
        targetProfileId: profile.id,
        targetUsername: profile.username,
        dryRun: false,
        outcome: 'refused',
        detail: 'confirmUsername mismatch',
      })
      return NextResponse.json({ error: 'Username confirmation did not match' }, { status: 400 })
    }

    const counts = await executeTestAccountCommsReset(admin, profile.id)
    logAdminAction({
      action: 'test_account_reset',
      adminUserId: gate.userId,
      targetProfileId: profile.id,
      targetUsername: profile.username,
      dryRun: false,
      counts,
      outcome: 'success',
    })
    return NextResponse.json({
      ok: true,
      dryRun: false,
      username: profile.username,
      profileId: profile.id,
      counts,
    })
  } catch (e) {
    if (e instanceof TestAccountResetRefusedError) {
      logAdminAction({
        action: 'test_account_reset',
        adminUserId: gate.userId,
        targetProfileId: profileId,
        dryRun: explicitDryRun,
        outcome: 'refused',
        detail: e.message,
      })
      return NextResponse.json({ error: e.message }, { status: 403 })
    }
    if (e instanceof TestAccountResetStepError) {
      logAdminAction({
        action: 'test_account_reset',
        adminUserId: gate.userId,
        targetProfileId: profileId,
        dryRun: explicitDryRun,
        outcome: 'error',
        detail: e.message,
        failedStep: e.step,
      })
      console.error('[admin/test-account-reset]', e.step, e.message)
      return NextResponse.json(
        { error: e.message, failedStep: e.step },
        { status: 500 },
      )
    }
    const message = e instanceof Error ? e.message : 'Reset failed'
    logAdminAction({
      action: 'test_account_reset',
      adminUserId: gate.userId,
      targetProfileId: profileId,
      dryRun: explicitDryRun,
      outcome: 'error',
      detail: message,
    })
    console.error('[admin/test-account-reset]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}