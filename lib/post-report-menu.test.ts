import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

describe('PostReportMenu', () => {
  it('uses shared ReportDialog and server report route', () => {
    const menu = fs.readFileSync('components/post-report-menu.tsx', 'utf8')
    assert.match(menu, /ReportDialog/)
    assert.match(menu, /CardOverflowMenu/)
    assert.match(menu, /kind: 'post'/)
    assert.doesNotMatch(menu, /\.from\('post_reports'\)\.insert/)
    assert.doesNotMatch(menu, /margo-post-report-menu__sheet-submit/)
  })

  it('PostReportMenu exposes owner Edit row when enabled', () => {
    const menu = fs.readFileSync('components/post-report-menu.tsx', 'utf8')
    assert.match(menu, /showOwnerEdit/)
    assert.match(menu, /onOwnerEdit/)
    assert.match(menu, /label: 'Edit'/)
  })

  it('PostCard uses shared PostReportMenu with owner delete', () => {
    const card = fs.readFileSync('components/post-card.tsx', 'utf8')
    assert.match(card, /<PostReportMenu/)
    assert.match(card, /showOwnerDelete/)
  })

  it('LyricBackThreadRow shows report menu for non-owners and delete for owners (not on shells)', () => {
    const row = fs.readFileSync('components/lyric-back-thread-row.tsx', 'utf8')
    assert.match(row, /showReportMenu/)
    assert.match(row, /showOwnerMenu/)
    assert.match(row, /PostReportMenu/)
    assert.match(row, /myId && !isOwner && !contentRemoved/)
    assert.match(row, /showOwnerEdit/)
    assert.match(row, /showOwnerDelete/)
    assert.match(row, /LyricBackPanelCompose/)
    assert.match(row, /mode="edit"/)
    assert.match(row, /DeleteMomentDialog/)
    assert.match(row, /target="lyric-back"/)
    assert.match(row, /ownerMenuAnchor="lyric-back-thread"/)
    assert.match(row, /contentRemoved/)
  })
})

describe('posts/report API route', () => {
  it('validates session, rate limit, and email hook placeholder', () => {
    const route = fs.readFileSync('app/api/posts/report/route.ts', 'utf8')
    assert.match(route, /consumeHourlyApiRateLimit/)
    assert.match(route, /failOpenOnDbError: true/)
    assert.match(route, /parsePostReportBody/)
    assert.match(route, /author_profile_id === userId/)
    assert.match(route, /already_reported/)
    assert.match(route, /runReportEmailAfterInsert/)
    assert.doesNotMatch(route, /after\(/)
    assert.match(route, /reason_note/)
  })
})