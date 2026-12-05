/** Hub + profile message badges — cap display at 99+. */
export function formatUnreadBadgeCount(count: number): string {
  if (count <= 0) return ''
  if (count > 99) return '99+'
  return String(count)
}