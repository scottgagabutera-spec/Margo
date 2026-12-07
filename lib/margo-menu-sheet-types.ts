import type { ReactNode } from 'react'

export type MargoMenuSheetRowTone = 'default' | 'destructive'

export type MargoMenuSheetRow = {
  id: string
  label: string
  tone?: MargoMenuSheetRowTone
  disabled?: boolean
  icon?: ReactNode
  href?: string
  /** Thin rule above this row (e.g. before destructive actions). */
  separatorBefore?: boolean
  onSelect: () => void
}

export type MargoMenuPresentation = 'popover' | 'sheet' | 'confirm'

export type MargoMenuSheetConfirmProps = {
  variant: 'confirm'
  presentation?: 'confirm'
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  message?: ReactNode
  primaryLabel: string
  secondaryLabel?: string
  onPrimary: () => void
  primaryBusy?: boolean
  /** Gold brand primary (publish). Default destructive (delete). */
  primaryTone?: 'brand' | 'destructive'
  zIndex?: number
  returnFocusRef?: React.RefObject<HTMLElement | null>
  children?: ReactNode
}

export type MargoMenuSheetMenuProps = {
  variant: 'menu'
  presentation?: 'popover' | 'sheet'
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  message?: ReactNode
  rows: MargoMenuSheetRow[]
  zIndex?: number
  returnFocusRef?: React.RefObject<HTMLElement | null>
  anchorRef?: React.RefObject<HTMLElement | null>
  /** Studio ⋯ — narrow menu aligned to trigger left edge. */
  popoverCompact?: boolean
  /** Popover below trigger, left edge aligned (Lyric Back owner row). */
  popoverAnchorStart?: boolean
  /** Extra root class for scoped menu styling. */
  popoverRootClass?: string
}

export type MargoMenuSheetProps = MargoMenuSheetMenuProps | MargoMenuSheetConfirmProps