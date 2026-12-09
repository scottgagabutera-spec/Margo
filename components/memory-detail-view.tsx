'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MargoAvatar } from '@/components/margo-avatar'
import { formatCount } from '@/lib/format-count'
import { MemoryDetailPhotoCarousel } from '@/components/memory-detail-photo-carousel'
import { MemoryDetailVideoPlayer } from '@/components/memory-detail-video-player'
import { MemoryCommentsBoard } from '@/components/memory-comments-board'
import { MemoryViewCount } from '@/components/memory-view-count'
import { MemoryIconChat, MemoryIconChevronRight, MemoryIconHeart, MemoryIconShareTray } from '@/components/memory-ui-icons'
import { formatMemoryDisplayDate } from '@/lib/memory/date-label'
import { memoryCaptionTitle } from '@/lib/memory/display-caption'
import { memoryHasVideo } from '@/lib/memory/memory-filter-kind'
import { memoryKindBadge } from '@/lib/memory/tile-labels'
import type { MemoryPublic, MemoryVisibility } from '@/lib/memory/types'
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
  onMemoryChange,
  onReplyPosted,
  onRecordView,
  onShare,
  onDelete,
  onPatchVisibility,
  resonateBusy,
  onToggleResonate,
}: {
  memory: MemoryWithViews
  onMemoryChange: (m: MemoryWithViews) => void
  onReplyPosted: () => void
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
  const storyBody = story && story !== heading ? story : ''
  const longStory = storyBody.length > 220

  const onCreateOwn = () => {
    if (!requireAuth()) return
    openFeedCreate(router, 'memory')
  }

  return (
    <article className="margo-memory-detail margo-memory-detail--v3">
      <MemoryDetailToolbar onCreate={onCreateOwn} />
      {isStory ? <StoryCover memory={memory} onRecordView={recordOnce} /> : null}
      <div className={`margo-memory-detail__layout${isStory ? ' margo-memory-detail__layout--story' : ''}`}>
        {!isStory ? (
          <MediaWithRail
            memory={memory}
            video={video}
            hasPhotos={hasPhotos}
            onQualifiedView={recordOnce}
            onShare={onShare}
            onComment={() => repliesRef.current?.scrollIntoView({ behavior: 'smooth' })}
            resonateBusy={resonateBusy}
            onToggleResonate={onToggleResonate}
            memoryLiked={memory.viewerResonated}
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
          repliesRef={repliesRef}
          onReplyPosted={onReplyPosted}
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

function StoryCover({
  memory,
  onRecordView,
}: {
  memory: MemoryWithViews
  onRecordView: () => void
}) {
  useEffect(() => {
    onRecordView()
  }, [onRecordView])

  const cover = memory.coverUrl || memory.photos.find((p) => p.mediaType === 'image')?.url
  return (
    <div className="margo-memory-detail__story-hero">
      <div className="margo-memory-detail__media-views">
        <MemoryViewCount count={memory.viewCount} />
      </div>
      {cover ? (
        <div
          className="margo-memory-detail__story-hero-media"
          style={{ backgroundImage: `url(${cover})` }}
          role="img"
          aria-label=""
        />
      ) : (
        <div className="margo-memory-detail__story-hero-media margo-memory-detail__story-hero-media--empty" />
      )}
    </div>
  )
}

function MediaWithRail({
  memory,
  video,
  hasPhotos,
  onQualifiedView,
  onShare,
  onComment,
  resonateBusy,
  onToggleResonate,
  memoryLiked,
}: {
  memory: MemoryWithViews
  video?: MemoryPublic['photos'][number]
  hasPhotos: boolean
  onQualifiedView: () => void
  onShare: () => void
  onComment: () => void
  resonateBusy: boolean
  onToggleResonate: () => void
  memoryLiked: boolean
}) {
  const replyCount = Math.max(memory.lyricBackCount ?? 0, 0)
  const resonateCount = memory.resonateCount ?? 0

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
        liked={memoryLiked}
        resonateCount={resonateCount}
        replyCount={replyCount}
        resonateBusy={resonateBusy}
        onToggleResonate={onToggleResonate}
        onShare={onShare}
        onComment={onComment}
      />
    </div>
  )
}

function MediaRail({
  liked,
  resonateCount,
  replyCount,
  resonateBusy,
  onToggleResonate,
  onShare,
  onComment,
}: {
  liked: boolean
  resonateCount: number
  replyCount: number
  resonateBusy: boolean
  onToggleResonate: () => void
  onShare: () => void
  onComment: () => void
}) {
  return (
    <div className="margo-memory-detail__rail" aria-label="Actions">
      <div className={`margo-memory-detail__rail-slot${liked ? ' margo-memory-detail__rail-slot--liked' : ''}`}>
        <button
          type="button"
          className="margo-memory-detail__rail-circle"
          aria-label="Resonate"
          aria-pressed={liked}
          disabled={resonateBusy}
          onClick={onToggleResonate}
        >
          <MemoryIconHeart size={22} filled={liked} />
        </button>
        <span className="margo-memory-detail__rail-num margo-count-nums" style={{ fontFamily: font }}>
          {resonateCount > 0 ? formatCount(resonateCount) : '\u00a0'}
        </span>
      </div>
      <div className="margo-memory-detail__rail-slot">
        <button type="button" className="margo-memory-detail__rail-circle" aria-label="Comments" onClick={onComment}>
          <MemoryIconChat size={22} />
        </button>
        <span className="margo-memory-detail__rail-num margo-count-nums" style={{ fontFamily: font }}>
          {replyCount > 0 ? formatCount(replyCount) : '\u00a0'}
        </span>
      </div>
      <div className="margo-memory-detail__rail-slot">
        <button type="button" className="margo-memory-detail__rail-circle" aria-label="Share" onClick={onShare}>
          <MemoryIconShareTray size={22} />
        </button>
        <span className="margo-memory-detail__rail-num" aria-hidden>
          {'\u00a0'}
        </span>
      </div>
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
  repliesRef,
  onReplyPosted,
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
  repliesRef: React.RefObject<HTMLDivElement | null>
  onReplyPosted: () => void
}) {
  const replyTotal = memory.lyricBackCount ?? 0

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

      {isStory ? (
        <h1 className="margo-memory-detail__story-title" style={{ fontFamily: lyricFont }}>
          {heading}
        </h1>
      ) : (
        <h1 className="margo-memory-detail__title" style={{ fontFamily: lyricFont }}>
          {heading}
        </h1>
      )}

      {isStory && storyBody ? (
        <StoryBody
          storyBody={storyBody}
          longStory={longStory}
          storyExpanded={storyExpanded}
          onExpandStory={onExpandStory}
        />
      ) : null}

      {isStory ? (
        <div className="margo-memory-detail-song-wrap margo-memory-detail-song-wrap--story">
          <MemoryDetailSongPlayer memory={memory} />
        </div>
      ) : (
        <div className="margo-memory-detail-song-wrap">
          <MemoryDetailSongPlayer memory={memory} />
        </div>
      )}

      {dateChip ? (
        <p className="margo-memory-detail__date" style={{ fontFamily: font }}>
          {dateChip}
        </p>
      ) : null}

      {isStory ? (
        <StoryActionBar
          memory={memory}
          resonateBusy={resonateBusy}
          onToggleResonate={onToggleResonate}
          onShare={onShare}
          onComment={() => repliesRef.current?.scrollIntoView({ behavior: 'smooth' })}
        />
      ) : null}

      <hr className="margo-memory-detail__rule" />

      <div ref={repliesRef}>
        <MemoryCommentsBoard memoryId={memory.id} replyTotal={replyTotal} onPosted={onReplyPosted} />
      </div>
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
      <p className="margo-memory-detail__story-prose" style={{ fontFamily: lyricFont, margin: 0, whiteSpace: 'pre-wrap' }}>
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

function StoryActionBar({
  memory,
  resonateBusy,
  onToggleResonate,
  onShare,
  onComment,
}: {
  memory: MemoryWithViews
  resonateBusy: boolean
  onToggleResonate: () => void
  onShare: () => void
  onComment: () => void
}) {
  const liked = memory.viewerResonated
  const replyCount = memory.lyricBackCount ?? 0
  return (
    <div className="margo-memory-detail__actbar" role="group" aria-label="Memory actions">
      <button
        type="button"
        className={`margo-memory-detail__actbar-item${liked ? ' margo-memory-detail__actbar-item--liked' : ''}`}
        disabled={resonateBusy}
        onClick={onToggleResonate}
        style={{ fontFamily: font }}
      >
        <MemoryIconHeart size={22} filled={liked} />
        {memory.resonateCount > 0 ? (
          <span className="margo-count-nums">{formatCount(memory.resonateCount)}</span>
        ) : null}
      </button>
      <button
        type="button"
        className="margo-memory-detail__actbar-item"
        onClick={onComment}
        style={{ fontFamily: font }}
      >
        <MemoryIconChat size={22} />
        {replyCount > 0 ? <span className="margo-count-nums">{formatCount(replyCount)}</span> : null}
      </button>
      <button type="button" className="margo-memory-detail__actbar-item" onClick={onShare} aria-label="Share" style={{ fontFamily: font }}>
        <MemoryIconShareTray size={22} />
      </button>
    </div>
  )
}
