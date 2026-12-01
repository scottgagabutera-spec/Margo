export type ProfileMediaKind = 'avatar' | 'cover'

/**
 * Single object per kind — each upload overwrites the same key (no orphan when MIME/ext changes).
 * Content-Type on the object reflects the uploaded file.
 */
export function profileMediaObjectKey(profileId: string, kind: ProfileMediaKind): string {
  const file = kind === 'avatar' ? 'avatar' : 'cover'
  return `users/${profileId}/${file}`
}