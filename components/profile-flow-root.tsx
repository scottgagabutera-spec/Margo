import type { ReactNode } from 'react'
import '@/app/profile/profile-surface.css'

export function ProfileFlowRoot({ children }: { children: ReactNode }) {
  return <div className="margo-profile-flow-root">{children}</div>
}
