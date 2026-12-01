'use client'
import { useEffect, useRef } from 'react'
import { keyboardEventKey } from '@/lib/keyboard-event-key'
import { usePathname, useRouter } from 'next/navigation'

function isAdminTriggerExemptPath(pathname: string | null): boolean {
  if (!pathname) return false
  const path = pathname.split('?')[0]
  if (path === '/signin' || path.startsWith('/auth/')) return true
  if (path === '/welcome' || path.startsWith('/welcome/')) return true
  if (path === '/apply-artist') return true
  if (path === '/admin' || path.startsWith('/admin/')) return true
  return false
}

/** Desktop-only hidden entry (B+G). Mobile long-press removed — it sent consumers to /admin. */
export function AdminTrigger() {
  const router = useRouter()
  const pathname = usePathname()
  const pressedKeys = useRef<Set<string>>(new Set())
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname

  useEffect(() => {
    if (isAdminTriggerExemptPath(pathname)) return undefined

    const goAdmin = () => {
      if (isAdminTriggerExemptPath(pathnameRef.current)) return
      if (typeof window !== 'undefined') {
        window.location.assign('/admin')
        return
      }
      router.push('/admin')
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isAdminTriggerExemptPath(pathnameRef.current)) return
      const k = keyboardEventKey(e)
      if (!k) return
      pressedKeys.current.add(k)
      if (pressedKeys.current.has('b') && pressedKeys.current.has('g')) {
        goAdmin()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      const k = keyboardEventKey(e)
      if (!k) return
      pressedKeys.current.delete(k)
    }
    const onBlur = () => {
      pressedKeys.current.clear()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    window.addEventListener('pagehide', onBlur)
    document.addEventListener('visibilitychange', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pagehide', onBlur)
      document.removeEventListener('visibilitychange', onBlur)
      pressedKeys.current.clear()
    }
  }, [router, pathname])

  return null
}