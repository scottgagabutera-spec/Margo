'use client'

import { useCallback, useEffect, useRef } from 'react'

const NEAR_BOTTOM_PX = 120

export interface UseConversationScrollOptions {
  /** Partner resolved and thread is ready to display messages. */
  ready: boolean
  loading: boolean
  messagesLength: number
  keyboardOpen: boolean
  /** Mobile thread shell owns visualViewport; skip duplicate keyboard scroll adjustment. */
  shellOwnsViewport?: boolean
  focusMessageId?: string | null
}

/**
 * Scroll policy for a dedicated conversation list container.
 * Does not force-scroll when the user has scrolled up to read history.
 */
export function useConversationScroll({
  ready,
  loading,
  messagesLength,
  keyboardOpen,
  shellOwnsViewport = false,
  focusMessageId = null,
}: UseConversationScrollOptions) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)
  const initialScrolledRef = useRef(false)
  const midPriorityRef = useRef(!!focusMessageId)
  const programmaticScrollRef = useRef(false)

  useEffect(() => {
    midPriorityRef.current = !!focusMessageId
  }, [focusMessageId])

  const distanceFromBottom = useCallback(() => {
    const el = scrollRef.current
    if (!el) return 0
    return el.scrollHeight - el.scrollTop - el.clientHeight
  }, [])

  const scrollToLatest = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current
    if (!el) return
    programmaticScrollRef.current = true
    el.scrollTo({ top: el.scrollHeight, behavior })
    isNearBottomRef.current = true
    requestAnimationFrame(() => {
      programmaticScrollRef.current = false
    })
  }, [])

  const handleScroll = useCallback(() => {
    if (programmaticScrollRef.current) return
    isNearBottomRef.current = distanceFromBottom() <= NEAR_BOTTOM_PX
  }, [distanceFromBottom])

  const handleUserScroll = useCallback(() => {
    if (programmaticScrollRef.current) return
    midPriorityRef.current = false
    handleScroll()
  }, [handleScroll])

  /** After the user sends — always show the latest message. */
  const scrollToLatestAfterSend = useCallback(() => {
    midPriorityRef.current = false
    requestAnimationFrame(() => scrollToLatest('smooth'))
  }, [scrollToLatest])

  // Initial load: partner + messages rendered
  useEffect(() => {
    if (!ready || loading) return
    if (initialScrolledRef.current) return
    const id = requestAnimationFrame(() => {
      if (focusMessageId) {
        const el = scrollRef.current?.querySelector(
          `[data-message-id="${CSS.escape(focusMessageId)}"]`,
        )
        if (el instanceof HTMLElement) {
          programmaticScrollRef.current = true
          el.scrollIntoView({ block: 'center', behavior: 'auto' })
          isNearBottomRef.current = distanceFromBottom() <= NEAR_BOTTOM_PX
          requestAnimationFrame(() => {
            programmaticScrollRef.current = false
          })
          initialScrolledRef.current = true
          return
        }
      }
      scrollToLatest('auto')
      initialScrolledRef.current = true
    })
    return () => cancelAnimationFrame(id)
  }, [ready, loading, messagesLength, scrollToLatest, focusMessageId, distanceFromBottom])

  // Incoming messages while following the conversation
  useEffect(() => {
    if (!initialScrolledRef.current) return
    if (midPriorityRef.current) return
    if (!isNearBottomRef.current) return
    const id = requestAnimationFrame(() => scrollToLatest('smooth'))
    return () => cancelAnimationFrame(id)
  }, [messagesLength, scrollToLatest])

  useEffect(() => {
    if (shellOwnsViewport) return
    if (!initialScrolledRef.current) return
    if (!keyboardOpen) return
    if (!isNearBottomRef.current) return
    const id = requestAnimationFrame(() => scrollToLatest('auto'))
    return () => cancelAnimationFrame(id)
  }, [shellOwnsViewport, keyboardOpen, scrollToLatest])

  useEffect(() => {
    if (shellOwnsViewport) return
    let rafId = 0
    const onViewportChange = () => {
      if (!initialScrolledRef.current) return
      if (!isNearBottomRef.current) return
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        rafId = 0
        scrollToLatest('auto')
      })
    }
    window.visualViewport?.addEventListener('resize', onViewportChange)
    window.addEventListener('resize', onViewportChange)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.visualViewport?.removeEventListener('resize', onViewportChange)
      window.removeEventListener('resize', onViewportChange)
    }
  }, [shellOwnsViewport, scrollToLatest])

  return {
    scrollRef,
    handleScroll: handleUserScroll,
    scrollToLatestAfterSend,
    isNearBottomRef,
    midPriorityRef,
    programmaticScrollRef,
  }
}