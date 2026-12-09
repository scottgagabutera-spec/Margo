'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { FoundingCreatorBadge } from '@/components/founding-creator-badge'
import { MARGO_FOUNDING_PROGRAM_CHANGED_EVENT } from '@/lib/founding-creators/program-live'
import { useForegroundCatchup } from '@/hooks/useForegroundCatchup'
import {
  normalizeFoundingCreatorProgress,
  type FoundingCreatorProgressView,
} from '@/lib/founding-creators/normalize-progress'

export function FoundingCreatorProgressCard({
  profileId,
  enabled,
}: {
  profileId: string
  enabled: boolean
}) {
  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState<FoundingCreatorProgressView | null>(null)

  const loadProgress = useCallback(async () => {
    if (!enabled) {
      setProgress(null)
      setLoading(false)
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { data, error } = await supabase.rpc('founding_creator_progress', {
      p_profile_id: profileId,
    })
    if (error) {
      setProgress(null)
    } else {
      setProgress(normalizeFoundingCreatorProgress(data))
    }
    setLoading(false)
  }, [profileId, enabled])

  useEffect(() => {
    void loadProgress()
  }, [loadProgress])

  useForegroundCatchup(loadProgress, enabled)

  useEffect(() => {
    const onChange = () => { void loadProgress() }
    window.addEventListener(MARGO_FOUNDING_PROGRAM_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(MARGO_FOUNDING_PROGRAM_CHANGED_EVENT, onChange)
  }, [loadProgress])

  if (!enabled) return null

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