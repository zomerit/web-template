/**
 * RFC 0151 §4.7 — the reload guard behind `lazyPage`. A chunk that fails to load is usually a release
 * that replaced it while the tab was open; reloading once picks up the new build. The
 * `sessionStorage` flag stops a second reload, so a chunk that is really broken reaches the route's
 * error boundary instead of looping. (`version-check.ts` guards Vite's own `vite:preloadError`; a
 * plain `import()` that fails never fires that event.)
 */

const RELOAD_FLAG = 'sapilon:lazy-page-reload'

const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed|Unable to preload CSS/i

/** True for the errors a stale or missing chunk throws, in each browser's wording. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  return CHUNK_ERROR.test(message)
}

type ReloadDeps = { storage?: Pick<Storage, 'getItem' | 'setItem'> | null; reload?: () => void }

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

/**
 * Reloads the page for a chunk error, once per tab session. Returns true when it reloaded, false
 * when the error is not a chunk error, a reload already happened, or storage is unavailable (no
 * flag means no guard, so never reload).
 */
export function reloadOnceForChunkError(error: unknown, deps: ReloadDeps = {}): boolean {
  if (!isChunkLoadError(error)) return false
  const storage = deps.storage === undefined ? defaultStorage() : deps.storage
  if (!storage) return false
  try {
    if (storage.getItem(RELOAD_FLAG)) return false
    storage.setItem(RELOAD_FLAG, String(Date.now()))
  } catch {
    return false
  }
  ;(deps.reload ?? (() => window.location.reload()))()
  return true
}

/** A page that loaded clears the flag, so the next release's stale chunk may reload again. */
export function clearChunkReloadFlag(
  storage: Pick<Storage, 'removeItem'> | null = defaultStorage() as Storage | null
): void {
  try {
    storage?.removeItem(RELOAD_FLAG)
  } catch {
    // Storage blocked: nothing to clear.
  }
}
