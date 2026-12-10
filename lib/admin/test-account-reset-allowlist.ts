/**
 * Supervised test accounts only — service-role reset refuses all other profile ids.
 * Add ids here after explicit operator approval (not production members).
 */
export const TEST_ACCOUNT_RESET_ALLOWLIST_PROFILE_IDS: readonly string[] = [
  '41c88b6d-e3bb-43db-ac46-8a5edb88ed56', // @gyjy (operator test)
] as const

export function isTestAccountResetAllowed(profileId: string): boolean {
  return TEST_ACCOUNT_RESET_ALLOWLIST_PROFILE_IDS.includes(profileId)
}