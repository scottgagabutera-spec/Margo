/** How long an unread row must stay visible before auto mark-read. */
export const NOTIFICATION_VISIBLE_READ_MS = 1000

export type NotificationReadRow = {
  id: string
  recipientId: string
  readAt: string | null
}

/** IDs in `ids` that are unread and belong to the signed-in user. */
export function unreadNotificationIdsForUser(
  notifications: NotificationReadRow[],
  ids: string[],
  userId: string,
): string[] {
  if (!userId || ids.length === 0) return []
  const want = new Set(ids)
  const out: string[] = []
  for (const n of notifications) {
    if (want.has(n.id) && n.recipientId === userId && !n.readAt) {
      out.push(n.id)
    }
  }
  return [...new Set(out)]
}

export function applyReadAtToNotifications<T extends { id: string; readAt: string | null }>(
  notifications: T[],
  ids: string[],
  readAt: string,
): T[] {
  if (ids.length === 0) return notifications
  const mark = new Set(ids)
  return notifications.map((n) => (mark.has(n.id) && !n.readAt ? { ...n, readAt } : n))
}

export function snapshotReadAt(
  notifications: NotificationReadRow[],
  ids: string[],
): Map<string, string | null> {
  const mark = new Set(ids)
  const map = new Map<string, string | null>()
  for (const n of notifications) {
    if (mark.has(n.id)) map.set(n.id, n.readAt)
  }
  return map
}

export function revertReadAtForIds<T extends { id: string; readAt: string | null }>(
  notifications: T[],
  ids: string[],
  previousReadAtById: Map<string, string | null>,
): T[] {
  if (ids.length === 0) return notifications
  const revert = new Set(ids)
  return notifications.map((n) => {
    if (!revert.has(n.id)) return n
    if (!previousReadAtById.has(n.id)) return n
    return { ...n, readAt: previousReadAtById.get(n.id) ?? null }
  })
}

export function mergeFailedMarkIds(existing: string[], failed: string[]): string[] {
  return [...new Set([...existing, ...failed])]
}

export function clearSucceededMarkIds(existing: string[], succeeded: string[]): string[] {
  if (succeeded.length === 0) return existing
  const done = new Set(succeeded)
  return existing.filter((id) => !done.has(id))
}