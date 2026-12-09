/** Hub Notifications tile — excludes DM alert rows (Messages tile owns those). */
export function hubNotificationsUnreadCount(
  notifications: ReadonlyArray<{ readAt: string | null; type: string }>,
): number {
  return notifications.filter((n) => !n.readAt && n.type !== 'message').length
}

export function hubHasUnreadFromCounts(messagesUnread: number, notificationsUnread: number): boolean {
  return messagesUnread > 0 || notificationsUnread > 0
}