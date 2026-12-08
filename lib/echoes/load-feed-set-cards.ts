import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { loadActiveEchoQuestion } from '@/lib/echoes/load-active'
import { echoTimeChoiceLabel } from '@/lib/echoes/time-choice'
import type { EchoSongPayload } from '@/lib/echoes/types'

export type EchoFeedSetCard = {
  id: string
  slug: string
  title: string
  isActive: boolean
  answerCount: number
  avatarUrls: string[]
  questionId: string | null
  latestAnswer: {
    displayName: string
    timeLabel: string
    payload: EchoSongPayload
  } | null
}

/** Feed Echoes tab — set list with active-set preview (batch queries, no per-set loop). */
export async function loadEchoFeedSetCards(): Promise<EchoFeedSetCard[]> {
  const admin = getSupabaseAdmin()
  const [{ data: sets }, active] = await Promise.all([
    admin.from('echo_question_sets').select('id, slug, title').order('created_at'),
    loadActiveEchoQuestion(),
  ])

  let activeAnswerCount = 0
  let activeAvatarUrls: string[] = []
  let activeLatest: EchoFeedSetCard['latestAnswer'] = null

  if (active) {
    const [{ count }, { data: answers }] = await Promise.all([
      admin
        .from('echo_answers')
        .select('id', { count: 'exact', head: true })
        .eq('question_id', active.questionId),
      admin
        .from('echo_answers')
        .select('profile_id, time_choice, payload, created_at')
        .eq('question_id', active.questionId)
        .order('created_at', { ascending: false })
        .limit(8),
    ])
    activeAnswerCount = count ?? 0
    const ids = [...new Set((answers ?? []).map((a) => a.profile_id))]
    if (ids.length) {
      const { data: profiles } = await admin
        .from('profiles')
        .select('id, avatar_url, display_name, username')
        .in('id', ids)
      activeAvatarUrls = (profiles ?? []).map((p) => p.avatar_url).filter(Boolean) as string[]
      const latest = answers?.[0]
      if (latest && profiles?.length) {
        const prof = profiles.find((p) => p.id === latest.profile_id)
        if (prof) {
          activeLatest = {
            displayName: (prof.display_name as string) || (prof.username as string) || 'Member',
            timeLabel: echoTimeChoiceLabel(latest.time_choice),
            payload: latest.payload as EchoSongPayload,
          }
        }
      }
    }
  }

  return (sets ?? []).map((set) => {
    const isActive = active?.setId === set.id
    return {
      id: set.id,
      slug: set.slug,
      title: isActive && active ? active.title : set.title,
      isActive,
      answerCount: isActive ? activeAnswerCount : 0,
      avatarUrls: isActive ? activeAvatarUrls : [],
      questionId: isActive && active ? active.questionId : null,
      latestAnswer: isActive ? activeLatest : null,
    }
  })
}