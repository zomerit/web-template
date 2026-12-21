import { STORAGE_KEY__TOKEN } from '../constants'
import { notifyNativeSignedOut } from './native-shell'

/**
 * Where the session token lives — the one place that reads or writes it (RFC 0101 §6.2).
 *
 * Normally `localStorage['token']`, shared by every tab: one browser, one signed-in user.
 *
 * Under dev sign-in (`VITE_DEV_BYPASS_AUTH=true`, the Build Server preview and local dev) the
 * token lives in `sessionStorage` instead, under a key scoped to the frame's `window.name`. Every
 * tab has its own sessionStorage, and two same-origin iframes in one tab — the studio's side-by-side
 * preview — share one but carry different names, so each tab and each frame can be a different
 * test user.
 *
 * Reads fall back to `localStorage`, and clears remove both: an app whose own `app-init.ts` still
 * writes `localStorage` (a project that hasn't taken the migration, Zomerit's own apps) keeps
 * working with the `_internal` code that goes through here.
 */

const DEV_USER_KEY = 'dev-user'
// Set by a sign-out, cleared by the next sign-in: this frame asked for the sign-in page.
const DEV_SIGNED_OUT_KEY = 'dev-signed-out'

/** Dev sign-in is on for this build. Vite replaces the flag with a constant at build time. */
export function devSignInEnabled(): boolean {
  return import.meta.env.VITE_DEV_BYPASS_AUTH === 'true'
}

// Read once: an app that later sets `window.name` itself must not move its own session.
let frameName: string | undefined

/** `token` in an unnamed top-level tab, `token@preview-b` in a frame named `preview-b`. */
export function frameKey(base: string): string {
  if (frameName === undefined) {
    try {
      frameName = window.name || ''
    } catch {
      frameName = ''
    }
  }
  return frameName ? `${base}@${frameName}` : base
}

/** Tests only — forget the cached frame name. */
export function resetFrameKeyForTests(): void {
  frameName = undefined
}

function read(storage: () => Storage, key: string): string | undefined {
  try {
    return storage().getItem(key) ?? undefined
  } catch {
    return undefined
  }
}

function write(storage: () => Storage, key: string, value: string): boolean {
  try {
    storage().setItem(key, value)
    return true
  } catch {
    return false
  }
}

function remove(storage: () => Storage, key: string): void {
  try {
    storage().removeItem(key)
  } catch {
    // storage unavailable — nothing stored there to remove
  }
}

const local = () => localStorage
const session = () => sessionStorage

/** The token dev sign-in stored for this tab or frame, ignoring any shared `localStorage` one. */
export function getFrameToken(): string | undefined {
  return devSignInEnabled() ? read(session, frameKey(STORAGE_KEY__TOKEN)) : undefined
}

/** The session token to send, if any. */
export function getToken(): string | undefined {
  return getFrameToken() ?? read(local, STORAGE_KEY__TOKEN)
}

/** Stores a new session token. */
export function setToken(token: string): void {
  if (devSignInEnabled() && write(session, frameKey(STORAGE_KEY__TOKEN), token)) {
    // A token the old bypass left behind would otherwise answer for frames that have none.
    remove(local, STORAGE_KEY__TOKEN)
    return
  }
  write(local, STORAGE_KEY__TOKEN, token)
}

/**
 * Drops the token — the api rejected it. Under dev sign-in the frame keeps who it was, so the next
 * boot signs back in as the same test user without asking (RFC 0101 P3).
 */
export function clearToken(): void {
  remove(session, frameKey(STORAGE_KEY__TOKEN))
  remove(local, STORAGE_KEY__TOKEN)
}

const SERVICES_KEY = 'services'

/**
 * The services that are on for the project (RFC 0127), as the last sign-in or refresh reported
 * them. `undefined` when the api never said (an older api) — callers then assume
 * nothing is off.
 */
export function getServices(): string[] | undefined {
  const raw = read(local, SERVICES_KEY)
  if (!raw) return undefined
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string') : undefined
  } catch {
    return undefined
  }
}

export function setServices(services: unknown): void {
  if (!Array.isArray(services)) return
  write(local, SERVICES_KEY, JSON.stringify(services))
}

/** True unless the api reported the services and this one is not among them. */
export function isServiceOn(key: string): boolean {
  return getServices()?.includes(key) ?? true
}

/** The Quick help progress copies (RFC 0126, `tour-progress.ts` — not imported, to avoid a cycle). */
function clearTourProgressCopies(): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith('tour:progress:')) localStorage.removeItem(key)
    }
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/**
 * Logout: drops the token and, under dev sign-in, who this frame was signed in as. The frame is
 * marked signed out, so its next boot shows the sign-in page — even under a test driver, which is
 * otherwise signed in as the owner by itself.
 */
export function endSession(): void {
  clearToken()
  clearTourProgressCopies()
  remove(session, frameKey(DEV_USER_KEY))
  if (devSignInEnabled()) write(session, frameKey(DEV_SIGNED_OUT_KEY), '1')
  // RFC 0135 §5.4 — in the iOS app: clear this site's data and show the app's sign-in screen.
  notifyNativeSignedOut()
}

/** This frame signed out and hasn't signed in since. */
export function isSignedOut(): boolean {
  return devSignInEnabled() && read(session, frameKey(DEV_SIGNED_OUT_KEY)) === '1'
}

/**
 * Logout under dev sign-in (the Build Server preview, local dev): there is no identity provider
 * session to end, so the session ends here and the app goes back to its start, which shows the
 * test-user page. Returns false, doing nothing, when dev sign-in is off — the caller then runs the
 * real logout (`POST /auth/logout` and the provider's end-session page).
 */
export function devSignOut(): boolean {
  if (!devSignInEnabled()) return false
  endSession()
  location.assign('/')
  return true
}

/** The test user this tab or frame signed in as through dev sign-in, if any. */
export function getDevUser(): string | undefined {
  return devSignInEnabled() ? read(session, frameKey(DEV_USER_KEY)) : undefined
}

export function setDevUser(email: string): void {
  write(session, frameKey(DEV_USER_KEY), email)
  remove(session, frameKey(DEV_SIGNED_OUT_KEY))
}
