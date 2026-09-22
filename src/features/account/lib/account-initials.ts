import type { AccountDto } from '../types'

/**
 * The letters an avatar shows in place of a photo: first + last initial, else the email's first
 * letter. Undefined when there is nothing to show — the avatar then falls back to a person icon.
 */
export function accountInitials(account: AccountDto | null): string | undefined {
  if (!account) return undefined
  const initials = (account.firstName?.[0] ?? '') + (account.lastName?.[0] ?? '')
  return initials.toUpperCase() || account.email?.[0]?.toUpperCase() || undefined
}
