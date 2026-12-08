'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { FoundingCreatorBadge } from '@/components/founding-creator-badge'

type Progress = {
  weeks_completed: number
  required_weeks: number
  percent: number
  program_week: number
  term_weeks: number
  posted_this_week: boolean
}

export function FoundingCreatorProgressCard({ profileId }: { profileId: string }) {
  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState<Progress | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      const supabase = createClient()
      const { data, error } = await supabase.rpc('founding_creator_progress', {
        p_profile_id: profileId,
      })
      if (cancelled) return
      if (error || !data) {
        setProgress(null)
      } else {
        setProgress(data as Progress)
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [profileId])

  if (loading) {
    return (
      <div className="margo-founding-progress-card margo-founding-progress-card--skeleton" aria-hidden>
        <span className="margo-founding-progress-card__sk-line margo-founding-progress-card__sk-line--title" />
        <span className="margo-founding-progress-card__sk-line" />
        <span className="margo-founding-progress-card__sk-line margo-founding-progress-card__sk-line--short" />
      </div>
    )
  }

  if (!progress) return null

  return (
    <section className="margo-founding-progress-card" aria-label="Founding Creator progress">
      <div className="margo-founding-progress-card__head">
        <FoundingCreatorBadge />
        <span className="margo-founding-progress-card__label">Your founder term</span>
      </div>
      <p className="margo-founding-progress-card__stat">
        <span className="margo-founding-progress-card__percent">{progress.percent}%</span>
        <span className="margo-founding-progress-card__detail">
          {progress.weeks_completed} of {progress.required_weeks} weeks with a lyric
        </span>
      </p>
      <p className="margo-founding-progress-card__week">
        Week {progress.program_week} of {progress.term_weeks}
        {progress.posted_this_week ? (
          <span className="margo-founding-progress-card__posted"> · Posted this week</span>
        ) : (
          <span className="margo-founding-progress-card__missed"> · No lyric yet this week</span>
        )}
      </p>
    </section>
  )
}