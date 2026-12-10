'use client'
import { useEffect, useState, useCallback } from 'react'
import { createClient, ensureBrowserRealtimeAuth } from '@/lib/supabase/client'
import { useIdentity } from '@/hooks/useIdentity'
import { useMessaging } from '@/hooks/useMessaging'
import { isPartnerUuid } from '@/lib/messages/partner-key'
import { resolveMessageEligibility, type FollowStatus } from '@/lib/message-eligibility'
import { resolveThreadPartner } from '@/lib/resolve-thread-partner'
import { markMessageNotificationsReadForMessageIds } from '@/lib/notifications/founding-welcome-read-sync'

const supabase = createClient()

export interface ThreadMessage {
  id: string
  senderId: string
  body: string
  createdAt: string
  readAt: string | null
}

export interface ThreadPartner {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  whoCanMessage: string
}

/**
 * Loads and live-syncs the message history between the signed-in user
 * and `otherUsername`, and determines send permission from the other
 * person's `who_can_message` setting (everyone / followers / no_one).
 *
 * canSend here is a client-side UX signal only (disables the Send
 * button early) — the real enforcement is the can_message() function
 * inside the messages table's RLS insert policy, so a direct API call
 * can't bypass this setting even if this client-side check were wrong
 * or skipped.
 *
 * "followers" means the SENDER must follow the RECIPIENT — checking
 * follower_id = sender, followee_id = recipient. An earlier version
 * of this had the two swapped, which checked the reverse relationship
 * and could both wrongly allow and wrongly block real cases.
 *
 * The realtime effect depends on `userId` (a stable primitive), not
 * the `user` object itself — see MessagingProvider for the shared
 * inbox/badge channel; this hook only opens a page-scoped thread channel.
 *
 * On successful send / mark-read, updates MessagingProvider locally so
 * the inbox preview and nav badge stay in sync without a remount.
 */
export function useThread(partnerKey: string) {
  const { user } = useIdentity()
  const userId = user?.id
  const { applyOutboundMessage, clearUnreadForPartner, refreshBadgeRpc } = useMessaging()
  const [partner, setPartner] = useState<ThreadPartner | null>(null)
  const [messages, setMessages] = useState<ThreadMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [canSend, setCanSend] = useState(false)
  const [blockedReason, setBlockedReason] = useState<string | null>(null)
  const [eligibilityReady, setEligibilityReady] = useState(false)
  const [sending, setSending] = useState(false)

  const loadThread = useCallback(async (uid: string, other: ThreadPartner) => {
    const { data, error } = await supabase
      .from('messages')
      .select('id, sender_id, body, read_at, created_at')
      .or(`and(sender_id.eq.${uid},recipient_id.eq.${other.id}),and(sender_id.eq.${other.id},recipient_id.eq.${uid})`)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Failed to load thread:', error)
      setLoading(false)
      return
    }
    setMessages((data || []).map(m => ({ id: m.id, senderId: m.sender_id, body: m.body, createdAt: m.created_at, readAt: m.read_at })))
    setLoading(false)

    const unreadIds = (data || []).filter(m => m.sender_id === other.id && !m.read_at).map(m => m.id)
    if (unreadIds.length > 0) {
      // Optimistic inbox row clear; RPC refresh runs after DB mark-read (avoids race).
      clearUnreadForPartner(other.id)
      const { error: readErr } = await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .in('id', unreadIds)
      if (readErr) {
        console.error('Failed to mark messages read:', readErr)
        void refreshBadgeRpc()
        return
      }
      void markMessageNotificationsReadForMessageIds(supabase, uid, unreadIds)
      await refreshBadgeRpc()
    }
  }, [clearUnreadForPartner, refreshBadgeRpc])

  useEffect(() => {
    if (!userId || !partnerKey) {
      setLoading(false)
      return
    }

    const uid = userId

    let active = true
    let channel: ReturnType<typeof supabase.channel> | null = null

    async function run() {
      setLoading(true)
      setLoadError(null)
      setEligibilityReady(false)
      setCanSend(false)
      setBlockedReason(null)
      const timeoutMs = 15_000
      let timedOut = false
      const watchdog = setTimeout(() => {
        timedOut = true
        setLoading(false)
        setLoadError('This conversation is taking too long to load.')
      }, timeoutMs)
      try {
        const row = await resolveThreadPartner(supabase, partnerKey)

        // Cancelled / timed-out mount — do not keep applying results.
        if (!active || timedOut) return
        if (!row) {
          setLoadError('This person could not be found.')
          setLoading(false)
          return
        }

        const other: ThreadPartner = {
          id: row.id,
          username: row.username,
          displayName: row.displayName,
          avatarUrl: row.avatarUrl,
          whoCanMessage: row.whoCanMessage,
        }
        setPartner(other)

        let followStatus: FollowStatus = null
        if (other.whoCanMessage === 'followers') {
          const { data: f } = await supabase
            .from('follows')
            .select('status')
            .eq('follower_id', uid)
            .eq('followee_id', other.id)
            .maybeSingle()
          followStatus = f ? (f.status as FollowStatus) : null
        }
        const eligibility = resolveMessageEligibility({
          whoCanMessage: other.whoCanMessage,
          followStatus,
          isOwnProfile: false,
          followKnown: true,
        })
        if (active && !timedOut) {
          setCanSend(eligibility.canSend)
          setBlockedReason(eligibility.blockedReason)
          setEligibilityReady(eligibility.followKnown)
        }

        if (!eligibility.canOpenThread) {
          setMessages([])
          return
        }

        await loadThread(uid, other)
        if (!active || timedOut) return

        // Unique topic per mount — shared `thread:uid:other` races under
        // Strict Mode / fast remount the same way Feed Realtime topics did.
        const topic =
          'thread:' + uid + ':' + other.id + ':' + Math.random().toString(36).slice(2, 10)
        try {
          ensureBrowserRealtimeAuth()
          channel = supabase
            .channel(topic)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
              const m: any = payload.new
              const belongsHere =
                (m.sender_id === uid && m.recipient_id === other.id) ||
                (m.sender_id === other.id && m.recipient_id === uid)
              if (!belongsHere) return
              setMessages(prev => {
                if (prev.some(existing => existing.id === m.id)) return prev
                return [...prev, { id: m.id, senderId: m.sender_id, body: m.body, createdAt: m.created_at, readAt: m.read_at }]
              })
              if (m.sender_id === other.id) {
                clearUnreadForPartner(other.id)
                void supabase
                  .from('messages')
                  .update({ read_at: new Date().toISOString() })
                  .eq('id', m.id)
                  .then(({ error }) => {
                    if (error) console.error('Failed to mark message read:', error)
                    else void refreshBadgeRpc()
                  })
              }
            })
            .subscribe()
        } catch (err) {
          console.error('useThread: realtime subscribe failed', err)
        }
      } catch (err) {
        console.error('useThread: load failed', err)
      } finally {
        clearTimeout(watchdog)
        // Always clear — cancelled mounts / hangs otherwise leave a near-black spinner.
        setLoading(false)
      }
    }

    run()

    return () => {
      active = false
      if (channel) void supabase.removeChannel(channel)
    }
  }, [userId, partnerKey, loadThread, clearUnreadForPartner, refreshBadgeRpc])

  const sendMessage = useCallback(async (body: string) => {
    if (!userId || !partner || !body.trim()) return
    setSending(true)
    const trimmed = body.trim()
    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: userId,
        recipient_id: partner.id,
        body: trimmed,
      })
      .select('id, sender_id, body, read_at, created_at')
      .single()
    setSending(false)
    if (error) {
      console.error('Failed to send message:', error)
      return
    }
    if (!data) return

    setMessages(prev => {
      if (prev.some(m => m.id === data.id)) return prev
      return [...prev, {
        id: data.id,
        senderId: data.sender_id,
        body: data.body,
        createdAt: data.created_at,
        readAt: data.read_at,
      }]
    })

    applyOutboundMessage({
      otherUser: {
        id: partner.id,
        username: partner.username,
        displayName: partner.displayName,
        avatarUrl: partner.avatarUrl,
      },
      body: data.body,
      createdAt: data.created_at,
      senderId: data.sender_id,
    })
  }, [userId, partner, applyOutboundMessage])

  return { partner, messages, loading, loadError, canSend, blockedReason, eligibilityReady, sending, sendMessage }
}
