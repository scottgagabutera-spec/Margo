export type ProfileSurfaceActionKey =
  | 'edit'
  | 'studio'
  | 'message'
  | 'share'
  | 'follow'

export function profileSurfaceActionKeys(opts: {
  isOwnProfile: boolean
  signedOut: boolean
}): ProfileSurfaceActionKey[] {
  if (opts.signedOut) return ['follow']
  if (opts.isOwnProfile) return ['edit', 'studio', 'message', 'share']
  return ['follow', 'message', 'share']
}