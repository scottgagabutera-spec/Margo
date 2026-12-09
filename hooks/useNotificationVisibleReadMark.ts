'use client'

import { useCallback, useEffect, useRef } from 'react'
import { NOTIFICATION_VISIBLE_READ_MS } from '@/lib/notifications/read-state'

/**
 * When an unread notification row stays intersecting the viewport (~1s),
 * batch its id into a single mark-read call. Opening the inbox alone does nothing.
 */
export function useNotificationVisibleReadMark(
  enabled: boolean,
  markReadBatch: (ids: string[]) => void,
) {
  const markRef = useRef(markReadBatch)
  markRef.current = markReadBatch
  const ioRef = useRef<IntersectionObserver | null>(null)
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const pendingRef = useRef(new Set<string>())
  const observedRef = useRef(new Map<string, HTMLElement>())

  const clearRowTimer = useCallback((id: string) => {
    const t = timersRef.current.get(id)
    if (t) {
      clearTimeout(t)
      timersRef.current.delete(id)
    }
  }, [])

  const flushPending = useCallback(() => {
    if (pendingRef.current.size === 0) return
    const ids = [...pendingRef.current]
    pendingRef.current.clear()
    markRef.current(ids)
  }, [])

  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined') return

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.getAttribute('data-notification-id')
          if (!id) continue
          const unread = entry.target.getAttribute('data-notification-unread') === '1'
          if (!unread) {
            clearRowTimer(id)
            continue
          }
          if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
            if (timersRef.current.has(id)) continue
            const t = setTimeout(() => {
              timersRef.current.delete(id)
              pendingRef.current.add(id)
              flushPending()
            }, NOTIFICATION_VISIBLE_READ_MS)
            timersRef.current.set(id, t)
          } else {
            clearRowTimer(id)
          }
        }
      },
      { root: null, threshold: [0, 0.25, 0.5, 1] },
    )
    ioRef.current = io
    for (const el of observedRef.current.values()) {
      io.observe(el)
    }
    return () => {
      io.disconnect()
      ioRef.current = null
      timersRef.current.forEach((t) => clearTimeout(t))
      timersRef.current.clear()
      pendingRef.current.clear()
    }
  }, [enabled, clearRowTimer, flushPending])

  const bindNotificationRow = useCallback(
    (id: string, unread: boolean) => (el: HTMLButtonElement | null) => {
      const io = ioRef.current
      const prev = observedRef.current.get(id)
      if (prev) {
        io?.unobserve(prev)
        observedRef.current.delete(id)
        clearRowTimer(id)
      }
      if (!el || !unread) return
      el.setAttribute('data-notification-id', id)
      el.setAttribute('data-notification-unread', unread ? '1' : '0')
      observedRef.current.set(id, el)
      io?.observe(el)
    },
    [clearRowTimer],
  )

  return { bindNotificationRow }
}