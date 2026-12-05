'use client'

import type { ReactNode } from 'react'
import { MargoMenuSheet, menuSheetFromLegacyActions } from '@/components/margo-menu-sheet'

export type MargoActionSheetTone = 'default' | 'destructive' | 'cancel'

export interface MargoActionSheetAction {
  id: string
  label: string
  tone?: MargoActionSheetTone
  disabled?: boolean
  onSelect: () => void
}

export interface MargoActionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  message?: ReactNode
  actions: MargoActionSheetAction[]
  zIndex?: number
}

/** Bottom menu sheet — delegates to MargoMenuSheet (shared profile system UI). */
export function MargoActionSheet({
  open,
  onOpenChange,
  title,
  message,
  actions,
  zIndex,
}: MargoActionSheetProps) {
  return (
    <MargoMenuSheet
      variant="menu"
      presentation="sheet"
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      message={message}
      rows={menuSheetFromLegacyActions(actions)}
      zIndex={zIndex}
    />
  )
}