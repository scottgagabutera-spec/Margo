export function foundingCreatorNotificationHref(viewerUsername?: string | null): string {
  const u = (viewerUsername ?? '').replace(/^@/, '').trim()
  return u ? `/profile/${u}` : '/feed'
}