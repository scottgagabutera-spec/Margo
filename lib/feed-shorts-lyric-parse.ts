import { splitIntentionalParagraphs } from './moment-export/layout/text-layout.ts'

export type FeedShortsLyricRowRole = 'primary' | 'auxiliary'

export type FeedShortsLyricSourceRow = {
  text: string
  role: FeedShortsLyricRowRole
}

const PAREN_SUFFIX =
  /^(.+?)\s*[（(]([^）)]+)[）)]\s*$/

/** Predominantly Latin / punctuation — typical romanization or translation line. */
export function isLikelyAuxiliaryScriptLine(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  let latin = 0
  let other = 0
  for (const ch of trimmed) {
    if (/\s/.test(ch)) continue
    if (/[\p{Script=Latin}\p{M}0-9'’.,!?…\-:;]/u.test(ch)) latin += 1
    else other += 1
  }
  if (latin === 0) return false
  return other === 0 || latin >= other * 2
}

/**
 * Split moment text into display rows without rewriting lyrics.
 * Parenthetical glosses become a smaller auxiliary row; intentional \\n preserved.
 */
export function parseFeedShortsLyricRows(lyric: string): FeedShortsLyricSourceRow[] {
  const physical = splitIntentionalParagraphs(lyric)
  const rows: FeedShortsLyricSourceRow[] = []
  for (const line of physical) {
    if (line === '') {
      rows.push({ text: '', role: 'primary' })
      continue
    }
    const paren = line.match(PAREN_SUFFIX)
    if (paren) {
      rows.push({ text: paren[1], role: 'primary' })
      rows.push({ text: paren[2], role: 'auxiliary' })
      continue
    }
    const prev = rows[rows.length - 1]
    const role: FeedShortsLyricRowRole =
      prev
      && prev.role === 'primary'
      && prev.text.trim() !== ''
      && !isLikelyAuxiliaryScriptLine(prev.text)
      && isLikelyAuxiliaryScriptLine(line)
        ? 'auxiliary'
        : 'primary'
    rows.push({ text: line, role })
  }
  return rows
}