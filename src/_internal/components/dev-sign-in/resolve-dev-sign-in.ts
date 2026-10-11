/**
 * What dev sign-in does on boot (RFC 0101 §6.3). Pure, so every branch is a unit test.
 *
 * - `?dev-as=<email>` signs in as that user — the studio's "open in new tab", a journey's second
 *   user.
 * - `?dev-sign-in` shows the page even with a session — "Switch user".
 * - A session in this frame boots the app.
 * - A remembered user with no session means the api rejected the token (it expired, or the sandbox
 *   restarted with a new secret): sign back in as them without asking. Logout forgets the user.
 * - Under a test driver (`navigator.webdriver`) sign in as the owner, so journeys that open `/`
 *   keep working — unless this frame just signed out, which asks for the page.
 * - Otherwise, the page.
 */

export const PARAM_DEV_AS = 'dev-as'
export const PARAM_DEV_SIGN_IN = 'dev-sign-in'

export type DevSignInStep = { kind: 'boot' } | { kind: 'sign-in'; email: string } | { kind: 'page'; lastUsed?: string }

export type DevSignInInput = {
  search: URLSearchParams
  token: string | undefined
  devUser: string | undefined
  webdriver: boolean
  defaultEmail: string | undefined
  /** This frame signed out: it asked for the page, test driver or not. */
  signedOut?: boolean
}

// Domain labels can't contain a dot, so the regex can't backtrack (`[^\s@]+\.[^\s@]+` is quadratic).
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/

export function isEmail(value: string | null | undefined): value is string {
  return !!value && EMAIL.test(value.trim())
}

export function resolveDevSignIn({
  search,
  token,
  devUser,
  webdriver,
  defaultEmail,
  signedOut,
}: DevSignInInput): DevSignInStep {
  const as = search.get(PARAM_DEV_AS)?.trim()
  if (isEmail(as)) return { kind: 'sign-in', email: as }
  if (search.has(PARAM_DEV_SIGN_IN)) return { kind: 'page', lastUsed: devUser }
  if (token) return { kind: 'boot' }
  if (devUser) return { kind: 'sign-in', email: devUser }
  if (webdriver && defaultEmail && !signedOut) return { kind: 'sign-in', email: defaultEmail }
  return { kind: 'page', lastUsed: devUser }
}

/** The current URL without the dev sign-in params — the app must never see them. */
export function withoutDevParams(url: string): string {
  const u = new URL(url)
  u.searchParams.delete(PARAM_DEV_AS)
  u.searchParams.delete(PARAM_DEV_SIGN_IN)
  return `${u.pathname}${u.search}${u.hash}`
}

/** The placeholder the web-template's env example ships with — not anyone's real address. */
const PLACEHOLDER_EMAILS = new Set(['you@exampl.com', 'you@example.com'])

/** `VITE_DEV_EMAIL`, when it names someone. */
export function usableDefaultEmail(email: string | undefined): string | undefined {
  const trimmed = email?.trim()
  return isEmail(trimmed) && !PLACEHOLDER_EMAILS.has(trimmed.toLowerCase()) ? trimmed : undefined
}

/** `user<n>@example.test` with the lowest `n` nobody has — the new-test-user form's suggestion. */
export function suggestTestEmail(taken: string[]): string {
  const used = new Set(taken.map((e) => e.toLowerCase()))
  for (let n = 1; ; n++) {
    const email = `user${n}@example.test`
    if (!used.has(email)) return email
  }
}
