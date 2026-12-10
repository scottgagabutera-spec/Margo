'use client'

import { useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import {
  useMessageThreadViewport,
  type MessageThreadViewportScrollRefs,
} from '@/hooks/useMessageThreadViewport'

export interface MargoConversationLayoutProps {
  header: ReactNode
  children: ReactNode
  /** Fixed composer (e.g. KeyboardSafeCtaBar) — rendered as sibling; stays out of scroll flow. */
  composer: ReactNode
  scrollRef?: RefObject<HTMLDivElement | null>
  onScroll?: () => void
  /**
   * Mobile thread: full viewport under conversation header (no MargoNav above).
   * Desktop: offset below --nav-height.
   */
  compactTopChrome?: boolean
  /** Keep short threads anchored just above the composer. */
  anchorMessagesToBottom?: boolean
  /** Mobile thread visualViewport scroll sync (single keyboard owner). */
  threadViewportScroll?: MessageThreadViewportScrollRefs | null
}

const shellBase: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  background: 'var(--bg)',
  boxSizing: 'border-box',
}

const scrollRegion: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  WebkitOverflowScrolling: 'touch',
  paddingTop: '16px',
  paddingLeft: '20px',
  paddingRight: '20px',
  paddingBottom: '12px',
}

/**
 * Three-zone conversation frame: fixed header, scrollable message list, fixed composer.
 * The message list is the only scroll owner; document/window must not scroll the thread.
 */
export function MargoConversationLayout({
  header,
  children,
  composer,
  scrollRef,
  onScroll,
  compactTopChrome = false,
  anchorMessagesToBottom = false,
  threadViewportScroll = null,
}: MargoConversationLayoutProps) {
  const shellRef = useRef<HTMLDivElement>(null)
  const shellOwnsKeyboard = compactTopChrome && !!threadViewportScroll

  const viewportScrollFallback: MessageThreadViewportScrollRefs = {
    scrollRef: { current: null },
    isNearBottomRef: { current: true },
    midPriorityRef: { current: false },
    focusMessageId: null,
    programmaticScrollRef: { current: false },
  }

  useMessageThreadViewport({
    enabled: shellOwnsKeyboard,
    shellRef,
    scroll: threadViewportScroll ?? viewportScrollFallback,
  })

  const shellStyle: CSSProperties = compactTopChrome
    ? {
        ...shellBase,
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        width: '100%',
        height: 'var(--margo-thread-vv-height, 100dvh)',
        marginTop: 0,
        zIndex: 1,
      }
    : {
        ...shellBase,
        height: 'calc(100dvh - var(--nav-height, 72px))',
        marginTop: 'var(--nav-height, 72px)',
      }

  const scrollPaddingBottom = shellOwnsKeyboard
    ? '12px'
    : 'calc(var(--margo-cta-bar-h, 72px) + 12px)'

  return (
    <>
      <div
        ref={shellRef}
        className="margo-conversation-shell"
        data-compact-top={compactTopChrome ? '1' : '0'}
        style={shellStyle}
      >
        {header}
        <div
          ref={scrollRef}
          onScroll={onScroll}
          style={{ ...scrollRegion, paddingBottom: scrollPaddingBottom }}
        >
          <div
            style={{
              maxWidth: '560px',
              width: '100%',
              margin: '0 auto',
              minHeight: anchorMessagesToBottom ? '100%' : undefined,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: anchorMessagesToBottom ? 'flex-end' : 'flex-start',
              gap: '10px',
            }}
          >
            {children}
          </div>
        </div>
        {shellOwnsKeyboard ? composer : null}
      </div>
      {!shellOwnsKeyboard ? composer : null}
    </>
  )
}