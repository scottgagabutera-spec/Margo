'use client'

import { createContext, useContext, type ReactNode } from 'react'

const AdminSignOutContext = createContext<(() => void) | null>(null)

export function AdminSignOutProvider({
  onSignOut,
  children,
}: {
  onSignOut: () => void
  children: ReactNode
}) {
  return <AdminSignOutContext.Provider value={onSignOut}>{children}</AdminSignOutContext.Provider>
}

export function useAdminSignOut(): () => void {
  const fn = useContext(AdminSignOutContext)
  if (!fn) {
    return () => {}
  }
  return fn
}