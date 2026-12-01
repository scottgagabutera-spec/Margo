import { createClient } from '@/lib/supabase/client'
import { uploadProfileAvatar as uploadProfileAvatarR2, uploadProfileCover } from '@/lib/profile-media-client-upload'

const supabase = createClient()

export { PROFILE_AVATAR_BUCKET, profileAvatarObjectPath } from '@/lib/profile-avatar-upload-path'
export { uploadProfileCover } from '@/lib/profile-media-client-upload'

/** Presigned R2 upload; updates `profiles.avatar_url`. Legacy Supabase URLs keep working. */
export async function uploadProfileAvatar(userId: string, file: File): Promise<string> {
  return uploadProfileAvatarR2(userId, file)
}

export async function clearProfileAvatar(userId: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', userId)
  if (error) throw error
}

export async function clearProfileCover(userId: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ cover_url: null })
    .eq('id', userId)
  if (error) throw error
}