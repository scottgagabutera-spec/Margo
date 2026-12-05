'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useMessaging } from '@/hooks/useMessaging'
import { useAuthGate } from '@/components/supabase-auth-provider'

const supabase = createClient()

/**
 * Prefer server unread count (RPC) when available; fall back to client conversation sum.
 */
export function useUnreadMessagesCount(): number {
  const clientSum = useMessaging().unreadCount
  const { user } = useAuthGate()
  const userId = user && !user.is_anonymous ? user.id : null
  const [serverCount, setServerCount] = useState<number | null>(null)
  const [rpcMissing, setRpcMissing] = useState(false)

  useEffect(() => {
    if (!userId) {
      setServerCount(null)
      return
    }
    let active = true
    void supabase
      .rpc('unread_messages_count', { p_user_id: userId })
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          const missing = /unread_messages_count|42883|does not exist/i.test(error.message)
          setRpcMissing(missing)
          setServerCount(null)
          return
        }
        setServerCount(typeof data === 'number' ? data : Number(data) || 0)
      })
    return () => { active = false }
  }, [userId, clientSum])

  useEffect(() => {
    if (!userId || rpcMissing) return
    const channel = supabase
      .channel(`unread-count:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${userId}` },
        () => setServerCount((n) => (n === null ? null : n + 1)),
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [userId, rpcMissing])

  if (serverCount !== null && !rpcMissing) return serverCount
  return clientSum
}