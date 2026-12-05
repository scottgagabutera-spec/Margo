import type { Metadata } from 'next'
import '../profile/profile-surface.css'

export const metadata: Metadata = {
  title: 'You',
}

export default function YouLayout({ children }: { children: React.ReactNode }) {
  return children
}
