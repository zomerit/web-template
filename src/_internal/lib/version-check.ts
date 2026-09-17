import { useAppVersionStore } from '../store/app-version'

const VERSION_FILE = 'version.json'
const CHECK_INTERVAL_MS = 5 * 60_000
// Focus changes and the interval can coincide; one request covers them.
const MIN_CHECK_GAP_MS = 30_000
const PRELOAD_RELOAD_KEY = 'app-version:preload-reload'

let installed = false
let lastCheckAt = 0

/** The build this tab is running, from the `appVersion()` Vite plugin. Absent in dev. */
export function currentAppVersion(): string | undefined {
  return (import.meta.env as Record<string, string | undefined>).VITE_APP_VERSION
}

export function parseVersionFile(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null
  const version = (body as { version?: unknown }).version
  return typeof version === 'string' && version.trim() ? version : null
}

/**
 * Reads the published `version.json` and flags an update when it names another build. Any
 * failure is ignored: an unreachable server is the connectivity gate's concern, and a site
 * published before this file existed simply never prompts.
 */
export async function checkForUpdate(current: string, fetchFn: typeof fetch = globalThis.fetch): Promise<void> {
  try {
    const res = await fetchFn(`${import.meta.env.BASE_URL}${VERSION_FILE}`, { cache: 'no-store' })
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return
    const latest = parseVersionFile(await res.json())
    if (latest && latest !== current) useAppVersionStore.getState().updateFound(latest)
  } catch {
    // See above.
  }
}

/**
 * A lazy chunk failed to load — usually because a newer publish replaced it. Reloads once per
 * build; if the same build fails again, returns false so the error reaches the error boundary
 * instead of looping.
 */
export function reloadForMissingChunk(current: string, storage: Storage = sessionStorage): boolean {
  try {
    if (storage.getItem(PRELOAD_RELOAD_KEY) === current) return false
    storage.setItem(PRELOAD_RELOAD_KEY, current)
  } catch {
    return false
  }
  window.location.reload()
  return true
}

/**
 * Watches for a newer published build while the app is open: on returning to the tab, on
 * coming back online, and every few minutes while visible. Inert in dev and in builds without
 * an app version.
 */
export function installVersionCheck(): void {
  const current = currentAppVersion()
  if (installed || !current || import.meta.env.DEV) return
  installed = true

  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForMissingChunk(current)) event.preventDefault()
  })

  const check = () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - lastCheckAt < MIN_CHECK_GAP_MS) return
    lastCheckAt = Date.now()
    void checkForUpdate(current)
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('online', check)
  window.setInterval(check, CHECK_INTERVAL_MS)
}
