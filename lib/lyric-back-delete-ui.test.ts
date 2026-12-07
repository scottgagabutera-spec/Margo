import assert from 'node:assert/strict'
import fs from 'node:fs'
import { describe, it } from 'node:test'

describe('Lyric Back delete UI', () => {
  it('uses modal confirm (DeleteMomentDialog), not inline MargoDeleteConfirm', () => {
    const src = fs.readFileSync('components/lyric-back-thread-row.tsx', 'utf8')
    assert.match(src, /DeleteMomentDialog/)
    assert.doesNotMatch(src, /MargoDeleteConfirm/)
    assert.match(src, /target="lyric-back"/)
    assert.match(src, /zIndex=\{320\}/)
  })

  it('row blocks card navigation for owner menu surface', () => {
    const src = fs.readFileSync('components/lyric-back-thread-row.tsx', 'utf8')
    assert.match(src, /data-no-card-nav/)
    assert.match(src, /stopPropagation/)
  })

  it('popover menu panels accept pointer events (tap-through fix)', () => {
    const css = fs.readFileSync('app/globals.css', 'utf8')
    assert.match(
      css,
      /\.margo-menu-sheet-root--popover \.margo-menu-sheet__panel[\s\S]*pointer-events:\s*auto/,
    )
  })
})