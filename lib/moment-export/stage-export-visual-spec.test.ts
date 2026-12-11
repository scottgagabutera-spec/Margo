import test from 'node:test'
import assert from 'node:assert/strict'
import {
  lyricReadabilityScaleForShape,
  momentShapeToLayoutVariant,
  momentShapeToStageFormat,
  STAGE_VERTICAL_LYRIC_READABILITY_SCALE,
} from './stage-export-visual-spec.ts'

test('shape maps to layout variant and format', () => {
  assert.equal(momentShapeToLayoutVariant('vertical'), 'shorts')
  assert.equal(momentShapeToStageFormat('vertical'), 'shorts')
  assert.equal(momentShapeToLayoutVariant('square'), 'square')
  assert.equal(momentShapeToStageFormat('square'), 'feed')
  assert.equal(momentShapeToLayoutVariant('wide'), 'wide')
})

test('vertical readability scale is shared constant', () => {
  assert.equal(lyricReadabilityScaleForShape('vertical'), STAGE_VERTICAL_LYRIC_READABILITY_SCALE)
  assert.equal(lyricReadabilityScaleForShape('square'), 1)
})