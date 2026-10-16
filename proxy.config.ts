import type { ProxyOptions } from 'vite'

/** Where the dev server sends `/api` when the app's env says nothing — a lone local api. */
export const DEFAULT_API_TARGET = 'http://localhost:3400'

/**
 * Dev-server proxy: the app always calls `/api/...` relative (see `src/app/http.ts`), and Vite
 * forwards those calls to the api.
 *
 * The target is passed in rather than read here, because it belongs to the app's own
 * `.env.development.local` — one project, one api, one port. A shared default is what made
 * every project's dev server proxy into whichever api happened to hold 3400, which on a
 * machine running Sapilon is Sapilon's, where none of this project's routes exist.
 */
export function createProxyConfig(apiTarget: string): Record<string, string | ProxyOptions> {
  return {
    '/api': {
      target: apiTarget,
      changeOrigin: true,
      secure: false,
      // Long-running endpoints (e.g. create-project) can take several minutes.
      // Increase proxy timeouts so Vite dev server doesn't cut the connection.
      timeout: 10 * 60_000,
      proxyTimeout: 10 * 60_000,
      // RFC 0134 — Live updates' local socket (`/api/_live/socket`) is a WebSocket upgrade.
      ws: true,
    },
  }
}
