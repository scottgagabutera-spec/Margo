import test from 'node:test'
import assert from 'node:assert/strict'
import { STAGE_CARD_THEMES } from '../moment/stage-theme.ts'
import {
  contrastRatio,
} from '../ui/adaptive-text-color.ts'
import {
  resolveStageCardTextColors,
  STAGE_CARD_TEXT_MIN_BODY_CONTRAST,
  STAGE_CARD_TEXT_MIN_LYRIC_CONTRAST,
} from './stage-card-text-colors.ts'

test('theme backgrounds meet contrast targets for lyric, title and artist', () => {
  for (const theme of STAGE_CARD_THEMES) {
    const colors = resolveStageCardTextColors(theme.bg, {
      onLightCard: theme.markVariant === 'on-light',
    })
    assert.ok(
      contrastRatio(colors.lyric, theme.bg) >= STAGE_CARD_TEXT_MIN_LYRIC_CONTRAST,
      theme.id,
    )
    assert.ok(
      contrastRatio(colors.songTitle, colors.creditPlateFill) >= STAGE_CARD_TEXT_MIN_BODY_CONTRAST,
      theme.id,
    )
    assert.ok(
      contrastRatio(colors.artist, colors.creditPlateFill) >= STAGE_CARD_TEXT_MIN_BODY_CONTRAST,
      theme.id,
    )
    if (theme.markVariant === 'on-light') {
      assert.notEqual(
        colors.artist.toLowerCase(),
        '#e8c547',
        `${theme.id} artist should not be gold on light cards`,
      )
    }
  }
})