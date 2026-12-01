import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import {
  catalogUploadPutExpirySec,
  r2AccessKeyId,
  r2BucketName,
  r2S3Endpoint,
  r2SecretAccessKey,
} from '@/lib/r2/config'
import { publicCatalogMediaUrl } from '@/lib/r2/catalog-media-url'
import { profileMediaObjectKey, type ProfileMediaKind } from '@/lib/r2/profile-media-keys'

const MAX_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

function r2Client(): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: r2S3Endpoint(),
    credentials: {
      accessKeyId: r2AccessKeyId(),
      secretAccessKey: r2SecretAccessKey(),
    },
  })
}

function extForContentType(contentType: string): string {
  if (contentType === 'image/png') return 'png'
  if (contentType === 'image/webp') return 'webp'
  if (contentType === 'image/jpeg') return 'jpg'
  return 'jpg'
}

export async function presignProfileMediaUpload(opts: {
  profileId: string
  kind: ProfileMediaKind
  contentType: string
  byteLength: number
}): Promise<{
  url: string
  headers: Record<string, string>
  key: string
  publicUrl: string
  expiresInSec: number
}> {
  if (!IMAGE_TYPES.has(opts.contentType)) {
    throw new Error('Unsupported image type')
  }
  if (opts.byteLength < 1 || opts.byteLength > MAX_BYTES) {
    throw new Error('Image must be under 5 MB')
  }

  const ext = extForContentType(opts.contentType)
  const key = profileMediaObjectKey(opts.profileId, opts.kind, ext)
  const expiresInSec = catalogUploadPutExpirySec()
  const command = new PutObjectCommand({
    Bucket: r2BucketName(),
    Key: key,
    ContentType: opts.contentType,
    ContentLength: opts.byteLength,
    CacheControl: 'public, max-age=31536000, immutable',
  })
  const url = await getSignedUrl(r2Client(), command, { expiresIn: expiresInSec })
  return {
    url,
    headers: { 'Content-Type': opts.contentType, 'Content-Length': String(opts.byteLength) },
    key,
    publicUrl: publicCatalogMediaUrl(key),
    expiresInSec,
  }
}