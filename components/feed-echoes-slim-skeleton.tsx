'use client'

export function FeedEchoesSlimSkeleton() {
  return (
    <div className="margo-feed-echoes-slim margo-feed-echoes-slim--skeleton" aria-busy="true" aria-label="Loading Echoes">
      <div className="margo-feed-echoes-slim__main">
        <p className="margo-feed-echoes-slim__sk-label" />
        <p className="margo-feed-echoes-slim__sk-question" />
        <div className="margo-feed-echoes-slim__proof">
          <span className="margo-feed-echoes-slim__sk-avatars" />
          <span className="margo-feed-echoes-slim__sk-count" />
        </div>
      </div>
      <span className="margo-feed-echoes-slim__sk-plus" aria-hidden />
    </div>
  )
}