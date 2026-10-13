import { trimTrailing } from './trim-trailing'

/**
 * Where this app is served from (RFC 0117). On its own address that is `/`; when a publish puts it
 * on its server's one address it is `/<name>/` — Vite's `base`, built into the app as
 * `import.meta.env.BASE_URL`. Platform code and app code resolve everything that is *the app's own*
 * (its files, its router, its sign-in return) against it, and never against `/`.
 *
 * `/api`, `/ws` and `/files` belong to the server, not to an app: they stay absolute at the root and
 * never go through here.
 */

/** The app's mount with a trailing slash — `/` or `/studio/`. */
export const BASE_URL: string = import.meta.env.BASE_URL || '/'

/** `withBase('sw.js')` → `/studio/sw.js`. For the app's own static files only; never for `/api`. */
export function withBase(file: string): string {
  return `${BASE_URL}${file.replace(/^\/+/, '')}`
}

/** The router's basename for the base: `''` at `/`, `/studio` otherwise. */
export function baseRouterPath(): string {
  return trimTrailing(BASE_URL, '/')
}

/**
 * `pathname` without the app's mount — what the app's own routes see (`/studio/login-callback` →
 * `/login-callback`). Anything outside the mount comes back unchanged.
 */
export function appPathname(pathname: string = location.pathname): string {
  const mount = baseRouterPath()
  if (!mount) return pathname
  if (pathname === mount) return '/'
  return pathname.startsWith(`${mount}/`) ? pathname.slice(mount.length) : pathname
}
