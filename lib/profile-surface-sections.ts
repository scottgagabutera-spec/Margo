export type ProfileSurfaceSection = 'favorites' | 'memories' | 'signature' | 'songsPreview'

/** Visitor profiles hide empty optional sections; owner always sees surface to add. */
export function shouldShowProfileSurfaceSection(
  section: ProfileSurfaceSection,
  opts: {
    isOwnProfile: boolean
    hasContent: boolean
    loading?: boolean
    /** When known > 0, reserve the section with its skeleton until content arrives. */
    reserveForCount?: number | null
  },
): boolean {
  if (opts.isOwnProfile) return true
  if (opts.reserveForCount != null && opts.reserveForCount > 0) return true
  if (opts.loading) {
    return (
      section === 'memories'
      || section === 'favorites'
      || section === 'signature'
      || section === 'songsPreview'
    )
  }
  return opts.hasContent
}