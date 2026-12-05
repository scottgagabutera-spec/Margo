export type ProfileSurfaceSection = 'favorites' | 'memories' | 'signature' | 'songsPreview'

/** Visitor profiles hide empty optional sections; owner always sees surface to add. */
export function shouldShowProfileSurfaceSection(
  section: ProfileSurfaceSection,
  opts: { isOwnProfile: boolean; hasContent: boolean; loading?: boolean },
): boolean {
  if (opts.isOwnProfile) return true
  if (opts.loading) return section === 'memories'
  return opts.hasContent
}