/** Non-blocking Studio hint when a lyric row is hard to read in feed Shorts. */
export function lyricsRowNeedsShortsLineTip(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (t.length > 60) return true
  const sentenceEndings = t.match(/[.!?](?=\s|$)/g)
  return (sentenceEndings?.length ?? 0) >= 2
}

export function lyricsDraftNeedsShortsLineTip(draft: string): boolean {
  return draft.split('\n').some(lyricsRowNeedsShortsLineTip)
}