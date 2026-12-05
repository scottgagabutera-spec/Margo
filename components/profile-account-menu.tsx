'use client'

import type { RefObject } from 'react'
import { SettingsIcon, StudioIcon } from '@/components/icons'
import { MargoMenuSheet } from '@/components/margo-menu-sheet'
import type { MargoMenuSheetRow } from '@/lib/margo-menu-sheet-types'

function SignOutIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export type ProfileAccountMenuProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  triggerRef: RefObject<HTMLElement | null>
  showStudio: boolean
  onSignOut: () => void
}

export function ProfileAccountMenu({
  open,
  onOpenChange,
  triggerRef,
  showStudio,
  onSignOut,
}: ProfileAccountMenuProps) {
  const rows: MargoMenuSheetRow[] = [
    {
      id: 'settings',
      label: 'Account settings',
      href: '/settings',
      icon: <SettingsIcon size={20} color="currentColor" />,
      onSelect: () => {},
    },
  ]
  if (showStudio) {
    rows.push({
      id: 'studio',
      label: 'Studio',
      href: '/studio',
      icon: <StudioIcon size={20} color="currentColor" />,
      onSelect: () => {},
    })
  }
  rows.push({
    id: 'signout',
    label: 'Sign out',
    icon: <SignOutIcon />,
    onSelect: () => onSignOut(),
  })

  return (
    <MargoMenuSheet
      variant="menu"
      presentation="popover"
      open={open}
      onOpenChange={onOpenChange}
      rows={rows}
      anchorRef={triggerRef}
      returnFocusRef={triggerRef}
    />
  )
}