import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('promote settings connected accounts use fixed height rows and skeletons', async () => {
  const section = await readFile(
    new URL('../../components/promote/promote-settings-section.tsx', import.meta.url),
    'utf8',
  )
  const row = await readFile(
    new URL('../../components/promote/promote-settings-account-row.tsx', import.meta.url),
    'utf8',
  )
  assert.match(section, /PromoteSettingsAccountRow/)
  assert.match(section, /PROMOTE_PLATFORM_ORDER/)
  assert.doesNotMatch(section, /Loading connected accounts/)
  assert.doesNotMatch(section, /Updating connected accounts/)
  assert.match(row, /PROMOTE_SETTINGS_ACCOUNT_ROW_HEIGHT_PX = 64/)
  assert.match(row, /promote-skeleton/)
  assert.match(row, /PromotePlatformIconPlate/)
  assert.match(section, /Post to YouTube Shorts automatically/)
})