import { welcomeSeriesCopy, welcomeSeriesKindFromData } from '@/lib/welcome-series/copy'
import { foundingCreatorNotificationHref } from '@/lib/navigation/founding-creator-notification-href'

/**
 * Minimal fields required to resolve a notification tap destination.
 * Kept in lib/ so web UI and future native shells can share routing intent.
 */
export interface NotificationRouteInput {
  type: string
  actor?: { username: string } | null
  postId?: string | null
  data?: { kind?: string; message_id?: string } | null
}

export type NotificationHrefOptions = {
  /** Signed-in viewer username — used for self-directed system notices. */
  viewerUsername?: string | null
}

/**
 * Canonical in-app destination for a notification row.
 * Shared routing intent for web (Next.js Link) and future native navigation.
 */
export function notificationHref(
  n: NotificationRouteInput,
  opts?: NotificationHrefOptions,
): string {
  switch (n.type) {
    case 'message':
      return n.actor ? `/messages/${n.actor.username}` : '/messages'
    case 'resonate':
      return n.postId ? `/post/${n.postId}` : '/feed'
    case 'lyric_back':
      return n.postId ? `/post/${n.postId}` : '/feed'
    case 'memory_reply':
    case 'memory_lyric_reply':
      return n.postId ? `/memory/${n.postId}` : '/feed'
    case 'follow':
    case 'follow_request':
      return n.actor ? `/profile/${n.actor.username}` : '/feed'
    case 'artist_submitted':
    case 'artist_rejected':
      return '/apply-artist'
    case 'artist_approved':
      return '/studio'
    case 'system_welcome': {
      const kind = welcomeSeriesKindFromData(n.data)
      return kind ? welcomeSeriesCopy(kind).href : '/feed'
    }
    case 'founding_creator':
      return foundingCreatorNotificationHref({ messageId: n.data?.message_id })
    case 'warned':
    case 'frozen':
    case 'removed':
    case 'restored':
      return '/settings'
    default:
      return '/feed'
  }
}
