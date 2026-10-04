import { decide, type Compiled } from './evaluate'
import { accessApi } from './access-api'
import { getToken } from '../session-token'

// What the signed-in user may do, fetched once per session (RFC 0112 §10). Cosmetic — it only
// hides what the api would refuse — so until it is ready every check answers `false`.

export type AccessSnapshot = { ready: boolean; roles: string[]; compiled: Compiled }

const empty: AccessSnapshot = { ready: false, roles: [], compiled: { allow: [], deny: [] } }

let snapshot: AccessSnapshot = empty
let loadedFor: string | undefined
let inFlight: Promise<void> | null = null
const listeners = new Set<() => void>()

const publish = (next: AccessSnapshot) => {
  snapshot = next
  listeners.forEach((listener) => listener())
}

export const subscribeAccess = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getAccessSnapshot = () => snapshot

/** Loads access for the current session token, once. A different token (a new sign-in) reloads; no token resets. */
export function ensureAccess(): void {
  const token = getToken()
  if (!token) {
    loadedFor = undefined
    if (snapshot !== empty) publish(empty)
    return
  }
  if (loadedFor === token) return
  loadedFor = token
  const mine = (inFlight = (async () => {
    try {
      const me = await accessApi.me()
      if (inFlight !== mine || loadedFor !== token) return
      publish({
        ready: true,
        roles: me.roles,
        compiled: {
          allow: me.compiled.allow.map((pair) => ({ ...pair, effect: 'allow' as const })),
          deny: me.compiled.deny.map((pair) => ({ ...pair, effect: 'deny' as const })),
        },
      })
    } catch (error) {
      if (inFlight !== mine) return
      // An app without an access api answers 404 — nothing is allowed, and the dev is told why once.
      if (import.meta.env.DEV) console.warn('useAccess: /access/me failed, so every check answers false.', error)
      publish({ ...empty, ready: true })
    }
  })())
}

/** Forget what was loaded — after a change to the user's own access, or in tests. */
export function resetAccess(): void {
  loadedFor = undefined
  inFlight = null
  publish(empty)
}

export const checkAccess = (action: string, resource: string) =>
  snapshot.ready && decide(snapshot.compiled, action, resource)
