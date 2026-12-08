import type { EchoAnswerType } from './types'

export function echoQuestionCategoryLabel(answerType: EchoAnswerType): string {
  switch (answerType) {
    case 'song':
      return 'Music'
    case 'text':
    case 'event':
      return 'Life'
    case 'quiz':
      return 'Artists'
    default:
      return 'Echoes'
  }
}

export function echoQuestionTimeLeft(endsAt: string | null, isActive: boolean): string | null {
  if (!isActive) return 'Closed'
  if (!endsAt) return null
  const end = Date.parse(endsAt)
  if (Number.isNaN(end)) return null
  const diffMs = end - Date.now()
  if (diffMs <= 0) return 'Closed'
  const hours = Math.ceil(diffMs / (60 * 60 * 1000))
  if (hours < 48) return `${hours}h left`
  const days = Math.ceil(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} left`
}