'use client'

import { useEffect, useState } from 'react'
import { useIdentity } from '@/hooks/useIdentity'
import { uploadProfileCover } from '@/lib/profile-avatar-upload'
import { ImagePlusIcon } from '@/components/icons'
import { MargoPhotoSource } from '@/components/margo-photo-source'
import { TYPE, UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function CoverUpload({
  currentCoverUrl,
  onUploaded,
  onBeforePick,
}: {
  currentCoverUrl: string | null
  onUploaded?: (url: string) => void
  onBeforePick?: () => void
}) {
  const { user } = useIdentity()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [sourceOpen, setSourceOpen] = useState(false)
  const previewUrl = localPreview ?? currentCoverUrl

  useEffect(() => {
    setLocalPreview(null)
  }, [currentCoverUrl])

  const uploadFile = async (file: File) => {
    if (!user) return
    setUploading(true)
    setError(null)
    try {
      const url = await uploadProfileCover(user.id, file)
      setLocalPreview(url)
      onUploaded?.(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload cover. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          onBeforePick?.()
          setSourceOpen(true)
        }}
        disabled={uploading}
        aria-label={previewUrl ? 'Change cover photo' : 'Add cover photo'}
        style={{
          display: 'block',
          width: '100%',
          height: '120px',
          padding: 0,
          borderRadius: '16px',
          overflow: 'hidden',
          border: '1px solid var(--border)',
          background: previewUrl ? 'var(--surface-2)' : 'var(--surface)',
          position: 'relative',
          cursor: uploading ? 'not-allowed' : 'pointer',
        }}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <span style={{
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <ImagePlusIcon size={28} color="var(--gold)" />
          </span>
        )}
        <span style={{
          position: 'absolute',
          right: '10px',
          bottom: '10px',
          width: 'var(--margo-touch-min)',
          height: 'var(--margo-touch-min)',
          borderRadius: '50%',
          background: 'var(--margo-bar)',
          border: '1px solid var(--border-hi)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <ImagePlusIcon size={18} color="var(--gold)" />
        </span>
      </button>
      {error && (
        <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-secondary)', marginTop: '8px' }}>
          {error}
        </p>
      )}
      <MargoPhotoSource
        open={sourceOpen}
        onOpenChange={setSourceOpen}
        title="Cover photo"
        onFile={(file) => void uploadFile(file)}
      />
    </div>
  )
}
