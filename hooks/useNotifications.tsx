'use client'
import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useForegroundCatchup } from '@/hooks/useForegroundCatchup'
import { WELCOME_SERIES_REFRESH_EVENT } from '@/lib/welcome-series/client-sync'
import {
  applyReadAtToNotifications,
  clearSucceededMarkIds,
  mergeFailedMarkIds,
  revertReadAtForIds,
  snapshotReadAt,
  unreadNotificationIdsForUser,
} from '@/lib/notifications/read-state'
import { dispatchFoundingProgramChanged } from '@/lib/founding-creators/program-live'

// Cookie-session client (Phase 4 bridge). Reads/writes notifications under
// RLS require the JWT from the auth cookie — the old localStorage client 401s.
const supabase = createClient()

export type NotificationType =
  | 'message' | 'resonate' | 'follow' | 'follow_request'
  | 'lyric_back' | 'memory_reply' | 'memory_lyric_reply'
  | 'warned' | 'frozen' | 'removed' | 'restored'
  | 'artist_submitted' | 'artist_approved' | 'artist_rejected'
  | 'system_welcome'
  | 'founding_creator'

export type SystemWelcomeNotificationData = {
  kind?: string
  title?: string
  buttonLabel?: string
}

export interface Notification {
  id: string
  recipientId: string
  actorId: string | null
  type: NotificationType
  postId: string | null
  messageId: string | null
  data: SystemWelcomeNotificationData | null
  createdAt: string
  readAt: string | null
  actor: {
    id: string
    username: string
    displayName: string
    avatarUrl: string | null
  } | null
}

type ActorIdentity = NonNullable<Notification['actor']>

interface NotificationRow {
  id: string
  recipient_id: string
  actor_id: string | null
  type: NotificationType
  post_id: string | null
  message_id: string | null
  data?: SystemWelcomeNotificationData | null
  created_at: string
  read_at: string | null
}

const SELECT_COLUMNS =
  'id, recipient_id, actor_id, type, post_id, message_id, data, created_at, read_at'

/**
 * Profiles RLS blocks embedding many actors on notification rows (private
 * accounts the recipient does not yet follow). Hydrate identity via
 * profiles_for_my_notification_actors — security definer, scoped to actors
 * that appear on the caller's own notifications only.
 */
async function loadActorMap(actorIds: string[]): Promise<Map<string, ActorIdentity>> {
  const unique = [...new Set(actorIds.filter(Boolean))]
  const map = new Map<string, ActorIdentity>()
  if (unique.length === 0) return map

  const { data, error } = await supabase.rpc('profiles_for_my_notification_actors', {
    p_actor_ids: unique,
  })
  if (error) {
    console.error('Failed to load notification actors:', error)
    return map
  }
  for (const row of data || []) {
    map.set(row.id, {
      id: row.id,
      username: row.username,
      displayName: row.display_name || row.username,
      avatarUrl: row.avatar_url,
    })
  }
  return map
}

function isNotificationRow(raw: unknown): raw is NotificationRow {
  if (!raw || typeof raw !== 'object') return false
  const r = raw as NotificationRow
  return (
    typeof r.id === 'string'
    && typeof r.recipient_id === 'string'
    && typeof r.type === 'string'
    && typeof r.created_at === 'string'
  )
}

function mapRow(row: NotificationRow, actors: Map<string, ActorIdentity>): Notification {
  return {
    id: row.id,
    recipientId: row.recipient_id,
    actorId: row.actor_id,
    type: row.type,
    postId: row.post_id,
    messageId: row.message_id,
    data: row.data && typeof row.data === 'object' ? row.data : null,
    createdAt: row.created_at,
    readAt: row.read_at,
    actor: row.actor_id ? actors.get(row.actor_id) ?? null : null,
  }
}

export const NOTIFICATIONS_PAGE_SIZE = 30

async function fetchNotificationsMapped(userId: string, limit: number): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select(SELECT_COLUMNS)
    .eq('recipient_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  const rows = (data || []) as NotificationRow[]
  const actors = await loadActorMap(rows.map((r) => r.actor_id).filter(Boolean) as string[])
  return rows.map((r) => mapRow(r, actors))
}

async function fetchOneNotificationMapped(id: string): Promise<Notification | null> {
  const { data, error } = await supabase
    .from('notifications')
    .select(SELECT_COLUMNS)
    .eq('id', id)
    .maybeSingle()

  if (error || !data) {
    if (error) console.error('Failed to load notification:', error)
    return null
  }
  const row = data as NotificationRow
  const actors = await loadActorMap(row.actor_id ? [row.actor_id] : [])
  return mapRow(row, actors)
}

interface NotificationsContextValue {
  notifications: Notification[]
  unreadCount: number
  loading: boolean
  hasMoreNotifications: boolean
  loadMoreNotifications: () => void
  refetch: () => Promise<void>
  markAllRead: () => Promise<void>
  markNotificationRead: (id: string) => Promise<void>
  markNotificationsRead: (ids: string[]) => Promise<void>
  retryFailedNotificationMarksOnInboxOpen: () => void
  acceptFollowRequest: (notification: Notification) => Promise<void>
  declineFollowRequest: (notification: Notification) => Promise<void>
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null)

/**
 * Owns the single Realtime subscription for a signed-in user's
 * notifications. This must be mounted exactly once (in the root
 * layout) — Hub (desktop icon + mobile tab) and any remaining consumers
 * read from it via useNotifications() below instead of each opening
 * their own subscription. Two components independently subscribing to
 * the same `notifications:${userId}` channel topic previously caused the
 * "cannot add postgres_changes callbacks after subscribe()" crash when
 * desktop nav and mobile tab bar both mounted duplicate notification
 * listeners — keep a single provider.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  // Auth gate (not Identity): start the list fetch as soon as JWT is ready,
  // in parallel with ensureProfile — profile row is not required for RLS here.
  const { user: authUser, loading: authLoading } = useAuthGate()
  const userId =
    !authLoading && authUser && !authUser.is_anonymous ? authUser.id : undefined
  const signedOut = !authLoading && (!authUser || !!authUser.is_anonymous)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchLimit, setFetchLimit] = useState(NOTIFICATIONS_PAGE_SIZE)
  const [hasMoreNotifications, setHasMoreNotifications] = useState(false)
  const notificationsRef = useRef(notifications)
  notificationsRef.current = notifications
  const failedMarkIdsRef = useRef<string[]>([])
  const retryInboxOpenRef = useRef(false)

  const unreadCount = notifications.filter(n => !n.readAt).length

  const refetch = useCallback(async () => {
    if (!userId) return
    try {
      const mapped = await fetchNotificationsMapped(userId, fetchLimit)
      setNotifications(mapped)
      setHasMoreNotifications(mapped.length >= fetchLimit)
    } catch (error) {
      console.error('Failed to load notifications:', error)
    } finally {
      setLoading(false)
    }
  }, [userId, fetchLimit])

  const loadMoreNotifications = useCallback(() => {
    setFetchLimit((n) => n + NOTIFICATIONS_PAGE_SIZE)
  }, [])

  useForegroundCatchup(refetch, !!userId)

  useEffect(() => {
    if (!userId) return
    const onRefresh = () => { void refetch() }
    window.addEventListener(WELCOME_SERIES_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(WELCOME_SERIES_REFRESH_EVENT, onRefresh)
  }, [userId, refetch])

  useEffect(() => {
    if (authLoading) return

    if (signedOut || !userId) {
      setNotifications([])
      setFetchLimit(NOTIFICATIONS_PAGE_SIZE)
      setHasMoreNotifications(false)
      setLoading(false)
      return
    }

    let active = true

    setLoading(true)
    void refetch()

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        async (payload) => {
          if (!active) return
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string } | null
            if (oldRow?.id) {
              setNotifications((prev) => prev.filter((n) => n.id !== oldRow.id))
            }
            return
          }
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const rawNew = payload.new
            if (isNotificationRow(rawNew) && rawNew.recipient_id === userId) {
              const quick = mapRow(rawNew, new Map())
              if (active) {
                setNotifications((prev) => {
                  const without = prev.filter((n) => n.id !== quick.id)
                  return [quick, ...without].sort(
                    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                  )
                })
                if (quick.type === 'founding_creator') {
                  dispatchFoundingProgramChanged()
                  void import('@/lib/profile-warm').then(({ clearProfileWarmCache }) => {
                    clearProfileWarmCache()
                  })
                }
              }
            }
            const id = (rawNew as { id?: string } | null)?.id
            if (!id) return
            const mapped = await fetchOneNotificationMapped(id)
            if (!mapped || !active) {
              if (active) void refetch()
              return
            }
            setNotifications((prev) => {
              const without = prev.filter((n) => n.id !== mapped.id)
              return [mapped, ...without].sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
              )
            })
            if (mapped.type === 'founding_creator') {
              dispatchFoundingProgramChanged()
            }
          }
        }
      )
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [authLoading, signedOut, userId, refetch])

  useEffect(() => {
    if (authLoading || signedOut || !userId) return
    setLoading(true)
    void refetch()
  }, [fetchLimit, authLoading, signedOut, userId, refetch])

  const persistMarkRead = useCallback(
    async (ids: string[]) => {
      if (!userId || ids.length === 0) return

      const prev = notificationsRef.current
      const toMark = unreadNotificationIdsForUser(prev, ids, userId)
      if (toMark.length === 0) return

      const now = new Date().toISOString()
      const snap = snapshotReadAt(prev, toMark)

      setNotifications((current) => applyReadAtToNotifications(current, toMark, now))

      const { error } = await supabase
        .from('notifications')
        .update({ read_at: now })
        .eq('recipient_id', userId)
        .in('id', toMark)
        .is('read_at', null)

      if (error) {
        console.error('Failed to mark notifications read:', error)
        setNotifications((current) => revertReadAtForIds(current, toMark, snap))
        failedMarkIdsRef.current = mergeFailedMarkIds(failedMarkIdsRef.current, toMark)
        return
      }

      failedMarkIdsRef.current = clearSucceededMarkIds(failedMarkIdsRef.current, toMark)
    },
    [userId],
  )

  const markNotificationsRead = useCallback(
    async (ids: string[]) => {
      await persistMarkRead(ids)
    },
    [persistMarkRead],
  )

  const markNotificationRead = useCallback(
    async (id: string) => {
      await markNotificationsRead([id])
    },
    [markNotificationsRead],
  )

  const retryFailedNotificationMarksOnInboxOpen = useCallback(() => {
    if (!userId || failedMarkIdsRef.current.length === 0 || retryInboxOpenRef.current) return
    retryInboxOpenRef.current = true
    const ids = [...failedMarkIdsRef.current]
    void persistMarkRead(ids).finally(() => {
      retryInboxOpenRef.current = false
    })
  }, [userId, persistMarkRead])

  const markAllRead = useCallback(async () => {
    if (!userId) return
    const unreadIds = notificationsRef.current.filter((n) => !n.readAt).map((n) => n.id)
    await markNotificationsRead(unreadIds)
  }, [userId, markNotificationsRead])

  // Accepting flips the pending follows row to accepted — this also
  // fires the existing notify_on_follow trigger, which inserts a
  // separate 'follow' notification for the same recipient ("X started
  // following you"), arriving via the realtime INSERT listener above.
  // The follow_request notification itself is deleted since it's now
  // resolved, not left around as a stale action item.
  const acceptFollowRequest = useCallback(async (n: Notification) => {
    if (!userId || !n.actorId) return
    const { error: followErr } = await supabase
      .from('follows')
      .update({ status: 'accepted' })
      .eq('follower_id', n.actorId)
      .eq('followee_id', userId)
      .eq('status', 'pending')
    if (followErr) {
      console.error('Failed to accept follow request:', followErr)
      return
    }
    await supabase.from('notifications').delete().eq('id', n.id)
    setNotifications(prev => prev.filter(x => x.id !== n.id))
  }, [userId])

  const declineFollowRequest = useCallback(async (n: Notification) => {
    if (!userId || !n.actorId) return
    const { error: followErr } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', n.actorId)
      .eq('followee_id', userId)
      .eq('status', 'pending')
    if (followErr) {
      console.error('Failed to decline follow request:', followErr)
      return
    }
    await supabase.from('notifications').delete().eq('id', n.id)
    setNotifications(prev => prev.filter(x => x.id !== n.id))
  }, [userId])

  return (
    <NotificationsContext.Provider value={{
      notifications,
      unreadCount,
      loading,
      hasMoreNotifications,
      loadMoreNotifications,
      refetch,
      markAllRead,
      markNotificationRead,
      markNotificationsRead,
      retryFailedNotificationMarksOnInboxOpen,
      acceptFollowRequest,
      declineFollowRequest,
    }}>
      {children}
    </NotificationsContext.Provider>
  )
}

/**
 * Reads from the shared NotificationsProvider. Throws if used outside
 * it — that's intentional, since a silent fallback would let a future
 * component accidentally open its own duplicate subscription again.
 */
export function useNotifications() {
  const ctx = useContext(NotificationsContext)
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationsProvider')
  }
  return ctx
}
