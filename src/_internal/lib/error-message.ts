/**
 * Extract a human-readable message from an unknown error value.
 *
 * The generated API client returns `error` in several shapes depending on the
 * failure: a thrown `TypeError` (server down / network failure), a parsed JSON
 * error body (`{ message }` / `{ error }` / `{ detail }`), or a plain string.
 * Naively calling `String(error)` on an object yields `[object Object]`, so
 * always funnel client errors through this helper.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error == null) return fallback
  if (typeof error === 'string') return error || fallback
  if (error instanceof Error) return error.message || fallback

  if (typeof error === 'object') {
    const obj = error as Record<string, unknown>
    const candidate = obj.message ?? obj.error ?? obj.detail
    if (typeof candidate === 'string' && candidate) return candidate
  }

  return fallback
}
