import type { MomentShapeId } from '@/lib/moment/types'
import type { StageCardLayoutInput } from '@/lib/moment-export/layout/types'

/** Shared lyric bump for 9:16 promote, feed Shorts preview, and MP4 export. */
export const STAGE_VERTICAL_LYRIC_READABILITY_SCALE = 1.22

export type StageExportLayoutVariant = NonNullable<StageCardLayoutInput['layoutVariant']>

export function momentShapeToLayoutVariant(shapeId: MomentShapeId): StageExportLayoutVariant {
  if (shapeId === 'vertical') return 'shorts'
  if (shapeId === 'wide') return 'wide'
  return 'square'
}

export function momentShapeToStageFormat(shapeId: MomentShapeId): StageCardLayoutInput['format'] {
  return shapeId === 'vertical' ? 'shorts' : 'feed'
}

/** Lyric readability scale applied inside layout (preview + canvas export stay aligned). */
export function lyricReadabilityScaleForShape(shapeId: MomentShapeId): number {
  return shapeId === 'vertical' ? STAGE_VERTICAL_LYRIC_READABILITY_SCALE : 1
}

export function stageLayoutInputsForMomentShape(shapeId: MomentShapeId): Pick<
  StageCardLayoutInput,
  'format' | 'layoutVariant' | 'lyricReadabilityScale'
> {
  return {
    format: momentShapeToStageFormat(shapeId),
    layoutVariant: momentShapeToLayoutVariant(shapeId),
    lyricReadabilityScale: lyricReadabilityScaleForShape(shapeId),
  }
}