import type { ReactNode } from 'react'

export type MargoMenuSheetRowTone = 'default' | 'destructive'

export type MargoMenuSheetRow = {
  id: string
  label: string
  tone?: MargoMenuSheetRowTone
  disabled?: boolean
  icon?: ReactNode
  href?: string
  onSelect: () => void
}

export type MargoMenuSheetConfirmProps = {
  variant: 'confirm'
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  message?: string
  primaryLabel: string
  secondaryLabel?: string
  onPrimary: () => void
  primaryBusy?: boolean
  zIndex?: number
  returnFocusRef?: React.RefObject<HTMLElement | null>
}

export type MargoMenuSheetMenuProps = {
  variant: 'menu'
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  message?: ReactNode
  rows: MargoMenuSheetRow[]
  zIndex?: number
  returnFocusRef?: React.RefObject<HTMLElement | null>
}

export type MargoMenuSheetProps = MargoMenuSheetMenuProps | MargoMenuSheetConfirmProps