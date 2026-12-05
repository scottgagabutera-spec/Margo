import { USERNAME_MAX_LENGTH } from './username-validator.ts'

function mintTemporaryMemberHandle(): string {
  const digits = `${Date.now()}${Math.floor(Math.random() * 1000)}`.slice(-9)
  return `member${digits}`.slice(0, USERNAME_MAX_LENGTH)
}

/** Profiles row username must never be null at runtime (identity consumers assume string). */
export function coerceProfileUsername(raw: unknown): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (trimmed) return trimmed
  }
  return mintTemporaryMemberHandle()
}