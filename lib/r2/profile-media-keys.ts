export type ProfileMediaKind = 'avatar' | 'cover'

/** R2 object keys for profile photos — `users/{userId}/avatar|cover.{ext}`. */
export function profileMediaObjectKey(profileId: string, kind: ProfileMediaKind, ext: string): string {
  const safeExt = ext.replace(/^\./, '').toLowerCase() || 'jpg'
  const file = kind === 'avatar' ? 'avatar' : 'cover'
  return `users/${profileId}/${file}.${safeExt}`
}