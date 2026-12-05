export type FeedShortsPlaybackMark = {
  clipKey: string
  startedAtMs: number
  lastProgress: number
  completed: boolean
  playGeneration: number
}

export type FeedShortsSkipResult = {
  clipKey: string
  watchedMs: number
  progress: number
  completed: boolean
}

export function feedShortsClipKey(songId: string, lineId: number): string {
  return `${songId}_${lineId}`
}

export function beginShortsPlay(
  state: FeedShortsPlaybackMark | null,
  clipKey: string,
  nowMs: number,
): { mark: FeedShortsPlaybackMark; replay: boolean } {
  if (state && state.clipKey === clipKey && state.playGeneration >= 1) {
    return {
      mark: {
        clipKey,
        startedAtMs: nowMs,
        lastProgress: 0,
        completed: false,
        playGeneration: state.playGeneration + 1,
      },
      replay: true,
    }
  }
  return {
    mark: {
      clipKey,
      startedAtMs: nowMs,
      lastProgress: 0,
      completed: false,
      playGeneration: 1,
    },
    replay: false,
  }
}

export function updateShortsProgress(
  mark: FeedShortsPlaybackMark,
  progress: number,
): FeedShortsPlaybackMark {
  return {
    ...mark,
    lastProgress: Math.max(mark.lastProgress, progress),
    completed: mark.completed || progress >= 0.92,
  }
}

export function endShortsWatch(
  mark: FeedShortsPlaybackMark | null,
  nowMs: number,
): FeedShortsSkipResult | null {
  if (!mark) return null
  return {
    clipKey: mark.clipKey,
    watchedMs: Math.max(0, nowMs - mark.startedAtMs),
    progress: mark.lastProgress,
    completed: mark.completed,
  }
}