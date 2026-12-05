'use client'

import { useMessaging } from '@/hooks/useMessaging'

/**
 * Unread DM badge count — reads the single MessagingProvider store (no per-mount Realtime).
 */
export function useUnreadMessagesCount(): number {
  try {
    return useMessaging().badgeUnreadCount
  } catch {
    return 0
  }
}