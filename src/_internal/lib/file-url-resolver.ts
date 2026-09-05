/** Turns a `/files/<id>` reference into a readable URL, or `null` if it may not be read. */
export type FileUrlResolver = (fileId: string) => Promise<string | null>

const DEFAULT_TTL_MS = 10 * 60_000 // under the api's 15-minute presigned URL TTL
const NEGATIVE_TTL_MS = 30_000 // an id the server omitted is re-tried, but not on every render
const COALESCE_WINDOW_MS = 20

type CacheEntry = { url: string | null; expiresAt: number }

/**
 * Batches and caches calls to a `fetchUrls` endpoint (RFC 0086 §4.2). A document with a dozen
 * images must resolve in one round trip, not a dozen — every call made within the same tick
 * (or within `COALESCE_WINDOW_MS` of the first) is collected into a single `fetchUrls` request.
 */
export function createFileUrlResolver(
  fetchUrls: (fileIds: string[]) => Promise<Record<string, string>>,
  options?: { ttlMs?: number }
): FileUrlResolver {
  const ttlMs = options?.ttlMs ?? DEFAULT_TTL_MS
  const cache = new Map<string, CacheEntry>()
  const pending = new Map<string, Array<(url: string | null) => void>>()
  let timer: ReturnType<typeof setTimeout> | null = null

  function flush() {
    timer = null
    const ids = [...pending.keys()]
    const waiters = new Map(pending)
    pending.clear()

    fetchUrls(ids)
      .then((urls) => {
        const now = Date.now()
        for (const id of ids) {
          const url = urls[id] ?? null
          cache.set(id, { url, expiresAt: now + (url ? ttlMs : NEGATIVE_TTL_MS) })
          for (const resolve of waiters.get(id) ?? []) resolve(url)
        }
      })
      .catch(() => {
        for (const id of ids) {
          for (const resolve of waiters.get(id) ?? []) resolve(null)
        }
      })
  }

  return function resolveFile(fileId: string): Promise<string | null> {
    const cached = cache.get(fileId)
    if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.url)

    return new Promise((resolve) => {
      const waiters = pending.get(fileId)
      if (waiters) {
        waiters.push(resolve)
      } else {
        pending.set(fileId, [resolve])
      }
      timer ??= setTimeout(flush, COALESCE_WINDOW_MS)
    })
  }
}
