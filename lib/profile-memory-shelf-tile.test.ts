import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('profile shelf tile uses carousel meta without username row', () => {
  const tile = readFileSync(new URL('../components/profile-memory-tile.tsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../app/profile/profile-surface.css', import.meta.url), 'utf8')
  assert.match(tile, /MemoryShelfTileMeta variant="carousel"/)
  assert.doesNotMatch(tile, /below-user/)
  assert.match(tile, /margo-shelf-carousel-tile__title/)
  const globals = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.match(globals, /margo-shelf-carousel-tile__title[\s\S]*-webkit-line-clamp:\s*2/)
})