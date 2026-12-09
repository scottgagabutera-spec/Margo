'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MargoAvatar } from '@/components/margo-avatar'
import { formatCount } from '@/lib/format-count'
import { MemoryDetailPhotoCarousel } from '@/components/memory-detail-photo-carousel'
import { MemoryDetailVideoPlayer } from '@/components/memory-detail-video-player'
import { MemoryReplyComposer } from '@/components/memory-reply-composer'
import { MemoryRepliesList } from '@/components/memory-replies-list'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { MemoryViewCount } from '@/components/memory-view-count'
import { MemoryIconChat, MemoryIconChevronRight, MemoryIconHeart, MemoryIconSend } from '@/components/memory-ui-icons'
import { formatMemoryDisplayDate } from '@/lib/memory/date-label'
import { memoryCaptionTitle } from '@/lib/memory/display-caption'
import { memoryHasVideo } from '@/lib/memory/memory-filter-kind'
import { memoryKindBadge } from '@/lib/memory/tile-labels'
import type { MemoryPublic, MemoryVisibility } from '@/lib/memory/types'
import type { MemoryReplyRow } from '@/app/api/memories/[id]/replies/route'
import { LYRIC_FONT, UI_FONT } from '@/lib/fonts'
import { openFeedCreate } from '@/lib/feed-mix-nav'
import { MemoryDetailSongPlayer } from '@/components/memory-tile-song-chip'
import { FoundingCreatorBadge } from '@/components/founding-creator-badge'
import { useAuthGate } from '@/components/supabase-auth-provider'

const font = UI_FONT
const lyricFont = LYRIC_FONT

type MemoryWithViews = MemoryPublic & { viewCount?: number }

export function MemoryDetailView({
  memory: initial,
  replies,
  onMemoryChange,
  onRepliesRefresh,
  onRecordView,
  onShare,
  onDelete,
  onPatchVisibility,
  resonateBusy,
  onToggleResonate,
}: {
  memory: MemoryWithViews
  replies: MemoryReplyRow[]
  onMemoryChange: (m: MemoryWithViews) => void
  onRepliesRefresh: () => void
  onRecordView: () => void
  onShare: () => void
  onDelete: () => void
  onPatchVisibility: (v: MemoryVisibility) => void
  resonateBusy: boolean
  onToggleResonate: () => void
}) {
  const router = useRouter()
  const { requireAuth } = useAuthGate()
  const [memory, setMemory] = useState(initial)
  const [menuOpen, setMenuOpen] = useState(false)
  const [storyExpanded, setStoryExpanded] = useState(false)
  const viewLogged = useRef(false)
  const repliesRef = useRef<HTMLDivElement>(null)

  useEffect(() => setMemory(initial), [initial])

  const setMem = (m: MemoryPublic) => {
    const next = m as MemoryWithViews
    setMemory(next)
    onMemoryChange(next)
  }

  const kind = memoryKindBadge(memory)
  const isStory = kind === 'Story'
  const video = memory.photos.find((p) => p.mediaType === 'video')
  const hasPhotos = memory.photos.some((p) => p.mediaType === 'image')

  const recordOnce = useCallback(() => {
    if (viewLogged.current) return
    viewLogged.current = true
    onRecordView()
  }, [onRecordView])

  useEffect(() => {
    if (isStory || (hasPhotos && !video)) recordOnce()
  }, [isStory, hasPhotos, video, recordOnce])

  const dateChip = formatMemoryDisplayDate({
    dateGranularity: memory.dateGranularity,
    dateStart: memory.dateStart,
    dateEnd: memory.dateEnd,
    showDatePublicly: memory.showDatePublicly,
    createdAt: memory.createdAt,
    songCount: memory.songCount,
    photoCount: memory.photos.length,
  })
  const heading = memoryCaptionTitle(memory)
  const story = (memory.story || '').trim()
  const storyBody = story && story !== heading ? story : story || heading
  const longStory = storyBody.length > 220

  const onCreateOwn = () => {
    if (!requireAuth()) return
    openFeedCreate(router, 'memory')
  }

  return (
    <article className="margo-memory-detail margo-memory-detail--v3">
      <MemoryDetailToolbar onCreate={onCreateOwn} />
      <div className={`margo-memory-detail__layout${isStory ? ' margo-memory-detail__layout--story' : ''}`}>
        {!isStory ? (
          <MediaWithRail
            memory={memory}
            video={video}
            hasPhotos={hasPhotos}
            onQualifiedView={recordOnce}
            onMemoryChange={setMem}
            onShare={onShare}
            onComment={() => repliesRef.current?.scrollIntoView({ behavior: 'smooth' })}
          />
        ) : null}

        <DetailPanel
          memory={memory}
          isStory={isStory}
          heading={heading}
          storyBody={storyBody}
          longStory={longStory}
          storyExpanded={storyExpanded}
          onExpandStory={() => setStoryExpanded(true)}
          dateChip={dateChip}
          menuOpen={menuOpen}
          onMenuToggle={() => setMenuOpen((o) => !o)}
          onMenuClose={() => setMenuOpen(false)}
          onPatchVisibility={onPatchVisibility}
          onShare={onShare}
          onDelete={onDelete}
          resonateBusy={resonateBusy}
          onToggleResonate={onToggleResonate}
          onMemoryChange={setMem}
          replies={replies}
          repliesRef={repliesRef}
          onRepliesRefresh={onRepliesRefresh}
        />
      </div>
    </article>
  )
}

function MemoryDetailToolbar({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="margo-memory-detail__toolbar">
      <span aria-hidden />
      <button
        type="button"
        className="margo-memory-detail__create-top margo-memory-detail__create-top--mobile-only"
        onClick={onCreate}
        style={{ fontFamily: font }}
      >
        + Create
      </button>
    </div>
  )
}

function MediaWithRail({
  memory,
  video,
  hasPhotos,
  onQualifiedView,
  onMemoryChange,
  onShare,
  onComment,
}: {
  memory: MemoryWithViews
  video?: MemoryPublic['photos'][number]
  hasPhotos: boolean
  onQualifiedView: () => void
  onMemoryChange: (m: MemoryPublic) => void
  onShare: () => void
  onComment: () => void
}) {
  const replyCount = Math.max(memory.lyricBackCount ?? 0, 0)

  return (
    <div className="margo-memory-detail__media-col">
      <div className="margo-memory-detail__media-views">
        <MemoryViewCount count={memory.viewCount} />
      </div>
      {video ? (
        <MemoryDetailVideoPlayer
          src={video.url}
          poster={video.posterUrl}
          durationSec={video.durationSec}
          onQualifiedView={onQualifiedView}
        />
      ) : hasPhotos ? (
        <MemoryDetailPhotoCarousel photos={memory.photos} />
      ) : memory.coverUrl ? (
        <div className="margo-memory-detail-player margo-memory-detail-player--cover" style={{ backgroundImage: `url(${memory.coverUrl})` }} />
      ) : (
        <div className="margo-memory-detail__media-empty" />
      )}
      <MediaRail
        memory={memory}
        replyCount={replyCount}
        onMemoryChange={onMemoryChange}
        onShare={onShare}
        onComment={onComment}
      />
    </div>
  )
}

function MediaRail({
  memory,
  replyCount,
  onMemoryChange,
  onShare,
  onComment,
}: {
  memory: MemoryWithViews
  replyCount: number
  onMemoryChange: (m: MemoryPublic) => void
  onShare: () => void
  onComment: () => void
}) {
  return (
    <div className="margo-memory-detail__rail">
      <div className="margo-memory-detail__rail-heart margo-memory-detail__rail-pill">
        <MemoryResonateButton memory={memory} onMemoryChange={onMemoryChange} overlay compact />
      </div>
      <button type="button" className="margo-memory-detail__rail-btn margo-memory-detail__rail-pill" aria-label="Comments" onClick={onComment}>
        <MemoryIconChat size={20} />
        {replyCount > 0 ? (
          <span className="margo-memory-detail__rail-count margo-count-nums" style={{ fontFamily: font }}>
            {formatCount(replyCount)}
          </span>
        ) : null}
      </button>
      <button type="button" className="margo-memory-detail__rail-btn margo-memory-detail__rail-pill margo-memory-detail__rail-pill--icon" aria-label="Share" onClick={onShare}>
        <MemoryIconSend size={20} />
      </button>
    </div>
  )
}

function DetailPanel({
  memory,
  isStory,
  heading,
  storyBody,
  longStory,
  storyExpanded,
  onExpandStory,
  dateChip,
  menuOpen,
  onMenuToggle,
  onMenuClose,
  onPatchVisibility,
  onShare,
  onDelete,
  resonateBusy,
  onToggleResonate,
  onMemoryChange,
  replies,
  repliesRef,
  onRepliesRefresh,
}: {
  memory: MemoryWithViews
  isStory: boolean
  heading: string
  storyBody: string
  longStory: boolean
  storyExpanded: boolean
  onExpandStory: () => void
  dateChip: string | null
  menuOpen: boolean
  onMenuToggle: () => void
  onMenuClose: () => void
  onPatchVisibility: (v: MemoryVisibility) => void
  onShare: () => void
  onDelete: () => void
  resonateBusy: boolean
  onToggleResonate: () => void
  onMemoryChange: (m: MemoryPublic) => void
  replies: MemoryReplyRow[]
  repliesRef: React.RefObject<HTMLDivElement | null>
  onRepliesRefresh: () => void
}) {
  const [repliesExpanded, setRepliesExpanded] = useState(false)
  const replyTotal = Math.max(memory.lyricBackCount ?? 0, replies.length)
  const preview = replies[0]

  return (
    <div className="margo-memory-detail__panel">
      <div className="margo-memory-detail__panel-head">
        <div className="margo-memory-detail__author-block">
          <div className="margo-memory-detail__author-row">
            <Link href={`/profile/${memory.ownerUsername}`} className="margo-memory-detail__author-avatar" aria-label={`${memory.ownerDisplayName || memory.ownerUsername} profile`}>
              <MargoAvatar
                size="sm"
                imageUrl={memory.ownerAvatarUrl}
                username={memory.ownerUsername}
                displayName={memory.ownerDisplayName}
              />
            </Link>
            <div className="margo-memory-detail__author-text">
              <Link href={`/profile/${memory.ownerUsername}`} className="margo-memory-detail__author-name" style={{ fontFamily: font }}>
                {memory.ownerDisplayName || memory.ownerUsername}
                {memory.ownerIsFoundingCreator ? (
                  <span className="margo-memory-detail__author-badge">
                    <FoundingCreatorBadge compact />
                  </span>
                ) : null}
              </Link>
              <p className="margo-memory-detail__author-handle" style={{ fontFamily: font }}>
                @{memory.ownerUsername}
              </p>
            </div>
            <Link
              href={`/feed?tab=memories&by=${encodeURIComponent(memory.ownerUsername)}`}
              className="margo-memory-detail__more-btn margo-memory-detail__more-btn--desktop"
              style={{ fontFamily: font }}
            >
              <span className="margo-memory-detail__more-btn-text">More from @{memory.ownerUsername}</span>
              <MemoryIconChevronRight size={14} />
            </Link>
          </div>
          <Link
            href={`/feed?tab=memories&by=${encodeURIComponent(memory.ownerUsername)}`}
            className="margo-memory-detail__more-btn margo-memory-detail__more-btn--mobile"
            style={{ fontFamily: font }}
          >
            <span className="margo-memory-detail__more-btn-text">More from @{memory.ownerUsername}</span>
            <MemoryIconChevronRight size={14} />
          </Link>
        </div>
        {memory.isOwner ? (
          <div className="margo-memory-detail__owner-menu">
            <button type="button" aria-label="Memory options" onClick={onMenuToggle}>
              …
            </button>
            {menuOpen ? (
              <div className="margo-memory-detail__menu" style={{ fontFamily: font }}>
                <Link href={`/memories/${memory.id}/edit`} onClick={onMenuClose}>
                  Edit memory
                </Link>
                {(['public', 'followers', 'only_me'] as MemoryVisibility[]).map((v) => (
                  <button key={v} type="button" onClick={() => onPatchVisibility(v)}>
                    {v === 'only_me' ? 'Only me' : v.charAt(0).toUpperCase() + v.slice(1)}
                  </button>
                ))}
                <button type="button" onClick={onShare}>
                  Share
                </button>
                <button type="button" onClick={onDelete}>
                  Delete
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <h1 className="margo-memory-detail__title" style={{ fontFamily: lyricFont }}>
        {heading}
      </h1>

      <div className={isStory ? 'margo-memory-detail-song-wrap margo-memory-detail-song-wrap--story' : 'margo-memory-detail-song-wrap'}>
        <MemoryDetailSongPlayer memory={memory} />
      </div>

      {dateChip ? (
        <p className="margo-memory-detail__date" style={{ fontFamily: font }}>
          {dateChip}
        </p>
      ) : null}

      {isStory ? (
        <StoryBody
          storyBody={storyBody}
          longStory={longStory}
          storyExpanded={storyExpanded}
          onExpandStory={onExpandStory}
        />
      ) : null}

      {isStory ? (
        <EngageRow
          isStory={isStory}
          memory={memory}
          resonateBusy={resonateBusy}
          onToggleResonate={onToggleResonate}
          onMemoryChange={onMemoryChange}
        />
      ) : null}

      <hr className="margo-memory-detail__rule" />

      <MemoryRepliesPanel
        repliesRef={repliesRef}
        memoryId={memory.id}
        replyTotal={replyTotal}
        replies={replies}
        preview={preview}
        expanded={repliesExpanded}
        onExpand={() => setRepliesExpanded(true)}
        onPosted={onRepliesRefresh}
      />
    </div>
  )
}

function MemoryRepliesPanel({
  repliesRef,
  memoryId,
  replyTotal,
  replies,
  preview,
  expanded,
  onExpand,
  onPosted,
}: {
  repliesRef: React.RefObject<HTMLDivElement | null>
  memoryId: string
  replyTotal: number
  replies: MemoryReplyRow[]
  preview?: MemoryReplyRow
  expanded: boolean
  onExpand: () => void
  onPosted: () => void
}) {
  return (
    <div ref={repliesRef} className="margo-memory-detail__comments margo-memory-detail__replies-panel">
      {replyTotal > 0 ? (
        <>
          <div className="margo-memory-detail__replies-head">
            <span className="margo-memory-detail__replies-title margo-count-nums" style={{ fontFamily: font }}>
              {formatCount(replyTotal)} comments
            </span>
            {!expanded ? (
              <button type="button" className="margo-memory-detail__replies-view-all" onClick={onExpand} style={{ fontFamily: font }}>
                View all ›
              </button>
            ) : null}
          </div>
          {!expanded && preview ? (
            <div className="margo-memory-detail__replies-preview" style={{ fontFamily: font }}>
              <MargoAvatar size="xs" imageUrl={preview.actorAvatarUrl} username={preview.actorUsername} />
              <p>
                <span className="margo-memory-detail__comment-name">{preview.actorUsername}</span>{' '}
                {preview.body}
              </p>
            </div>
          ) : null}
          {expanded ? <MemoryRepliesList replies={replies} /> : null}
        </>
      ) : (
        <MemoryReplyComposer memoryId={memoryId} onPosted={onPosted} embedded />
      )}
    </div>
  )
}

function StoryBody({
  storyBody,
  longStory,
  storyExpanded,
  onExpandStory,
}: {
  storyBody: string
  longStory: boolean
  storyExpanded: boolean
  onExpandStory: () => void
}) {
  return (
    <div className={`margo-memory-detail__story-body${storyExpanded ? ' margo-memory-detail__story-body--open' : ''}`}>
      <p style={{ fontFamily: lyricFont, margin: 0, whiteSpace: 'pre-wrap' }}>
        {storyBody}
      </p>
      {longStory && !storyExpanded ? (
        <button type="button" className="margo-memory-detail__read-more" onClick={onExpandStory} style={{ fontFamily: font }}>
          Read more
        </button>
      ) : null}
    </div>
  )
}

function EngageRow({
  isStory,
  memory,
  resonateBusy,
  onToggleResonate,
  onMemoryChange,
}: {
  isStory: boolean
  memory: MemoryWithViews
  resonateBusy: boolean
  onToggleResonate: () => void
  onMemoryChange: (m: MemoryPublic) => void
}) {
  return (
    <div className="margo-memory-detail__engage">
      {isStory ? (
        <button
          type="button"
          className="margo-memory-detail__resonate-gold"
          disabled={resonateBusy}
          onClick={onToggleResonate}
          style={{ fontFamily: font }}
        >
          <MemoryIconHeart size={18} filled={memory.viewerResonated} />
          Resonate{memory.resonateCount > 0 ? ` · ${formatCount(memory.resonateCount)}` : ''}
        </button>
      ) : (
        <MemoryResonateButton memory={memory} onMemoryChange={onMemoryChange} />
      )}
    </div>
  )
}
