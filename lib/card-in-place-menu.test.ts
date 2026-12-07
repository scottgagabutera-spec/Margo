import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('CardOverflowMenu uses inline item action strip portal', () => {
  const menu = fs.readFileSync('components/card-overflow-menu.tsx', 'utf8')
  assert.match(menu, /MargoItemActionStrip/)
  assert.match(menu, /createPortal/)
  assert.match(menu, /margo-item-action-strip-slot/)
  assert.doesNotMatch(menu, /MargoInPlaceMenuOverlay/)
})

test('item action menu bus supports scroll close threshold', () => {
  const bus = fs.readFileSync('lib/margo-item-action-menu-bus.ts', 'utf8')
  assert.match(bus, /ITEM_ACTION_SCROLL_CLOSE_PX/)
  const menu = fs.readFileSync('components/card-overflow-menu.tsx', 'utf8')
  assert.match(menu, /ITEM_ACTION_SCROLL_CLOSE_PX/)
  assert.match(menu, /Escape/)
})

test('PostCard declares useFeedPostEvict before edit early return', () => {
  const src = fs.readFileSync('components/post-card.tsx', 'utf8')
  const editReturn = src.indexOf('if (editOpen && canOwnerEdit)')
  const evictHook = src.indexOf('const evictFeedPost = useFeedPostEvict()')
  assert.ok(editReturn > 0 && evictHook > 0)
  assert.ok(evictHook < editReturn)
})

test('delete moment uses centered MargoDeleteConfirmDialog', () => {
  const del = fs.readFileSync('components/delete-moment-dialog.tsx', 'utf8')
  assert.match(del, /MargoDeleteConfirmDialog/)
  assert.match(del, /removed from your profile and the feed/)
})