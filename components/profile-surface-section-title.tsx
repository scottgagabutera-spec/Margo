'use client'

type Props = {
  children: string
  className?: string
}

export function ProfileSurfaceSectionTitle({ children, className }: Props) {
  return (
    <p className={['margo-profile-surface-section-title', className].filter(Boolean).join(' ')}>
      {children}
    </p>
  )
}