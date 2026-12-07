import type { ReactNode } from 'react'
import { EditIcon } from '@/components/icons/edit-icon'
import { LockIcon } from '@/components/icons/lock-icon'
import { PlusIcon } from '@/components/icons/plus-icon'
import { PenLineIcon } from '@/components/icons/pen-line-icon'
import { TrashIcon } from '@/components/icons/trash-icon'
import { UnlockIcon } from '@/components/icons/unlock-icon'

export type MargoMenuActionIconId =
  | 'edit'
  | 'delete'
  | 'lock'
  | 'unlock'
  | 'plus'
  | 'replace'

export function margoMenuActionIcon(id: MargoMenuActionIconId): ReactNode {
  switch (id) {
    case 'edit':
      return <EditIcon size={20} />
    case 'delete':
      return <TrashIcon size={20} />
    case 'lock':
      return <LockIcon size={20} color="currentColor" />
    case 'unlock':
      return <UnlockIcon size={20} />
    case 'plus':
      return <PlusIcon size={20} />
    case 'replace':
      return <PenLineIcon size={20} />
    default:
      return null
  }
}