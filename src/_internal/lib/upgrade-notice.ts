import { withBase } from './base-url'

const NOTICE_FILE = 'upgrade.json'
// A publish removes its notice when the server is back. One still here after this long was left by
// a publish that died, and says nothing about now.
const NOTICE_MAX_AGE_MS = 15 * 60_000

/** Whether `body` is a notice written recently enough to still describe the server. */
export function isCurrentUpgradeNotice(body: unknown, now: number = Date.now()): boolean {
  if (!body || typeof body !== 'object') return false
  const startedAt = (body as { startedAt?: unknown }).startedAt
  if (typeof startedAt !== 'string') return false
  const at = Date.parse(startedAt)
  // Either side of now: the publisher's clock and this device's need not agree.
  return Number.isFinite(at) && Math.abs(now - at) <= NOTICE_MAX_AGE_MS
}

/**
 * Whether a publish says it is replacing the server right now — the `upgrade.json` it puts beside
 * the app's own files for the length of the restart. Read from where the app is served, so it
 * answers while the api does not.
 *
 * This only ever picks the words `<ConnectivityGate>` shows while the api is already unreachable. It
 * never decides whether the app is usable: that is the api answering again, whatever this says. Any
 * failure, a missing file and a stale one all read as "no notice".
 */
export async function readUpgradeNotice(fetchFn: typeof fetch = globalThis.fetch): Promise<boolean> {
  try {
    const res = await fetchFn(withBase(NOTICE_FILE), { cache: 'no-store' })
    // A dev server answers an unknown path with the app's HTML; only JSON is a notice.
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return false
    return isCurrentUpgradeNotice(await res.json())
  } catch {
    return false
  }
}
