type InboxPartnerRow = {
  otherUser?: { username?: string | null } | null
  unreadCount: number
}

export function partnerUnreadForProfileUsername(
  conversations: InboxPartnerRow[],
  profileUsername: string | null | undefined,
): number {
  if (!profileUsername) return 0
  return (
    conversations.find((c) => c.otherUser?.username === profileUsername)?.unreadCount ?? 0
  )
}