import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('lyric owner menu uses anchored popover not MargoActionSheet', () => {
  const lyric = fs.readFileSync('components/profile-lyric-row.tsx', 'utf8')
  assert.match(lyric, /CardOverflowMenu/)
  assert.doesNotMatch(lyric, /MargoActionSheet/)
  const overflow = fs.readFileSync('components/card-overflow-menu.tsx', 'utf8')
  assert.match(overflow, /MargoInPlaceMenuOverlay/)
})

test('remaining MargoActionSheet call sites are sheet category only', () => {
  const allowedSheets = [
    'app/profile/edit/page.tsx',
    'app/welcome/welcome-photo-picker.tsx',
    'components/margo-photo-source.tsx',
  ]
  const hits: string[] = []
  for (const file of [
    'app/profile/[username]/page.tsx',
    'app/profile/edit/page.tsx',
    'app/welcome/welcome-photo-picker.tsx',
    'components/margo-photo-source.tsx',
    'components/profile-lyric-row.tsx',
    'components/post-report-menu.tsx',
  ]) {
    const src = fs.readFileSync(file, 'utf8')
    if (/MargoActionSheet/.test(src)) hits.push(file)
  }
  assert.deepEqual(hits.sort(), allowedSheets.sort())
})