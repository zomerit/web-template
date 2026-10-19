import { appPathname } from '@internal/lib'

/**
 * Pages under `/public/` are for people who aren't signed in — a customer opening a shared quote,
 * booking a slot. The app boots them without sign-in and renders them outside the shell. A session
 * already in the tab is kept, never required.
 */
export function isPublicPath(pathname = appPathname()): boolean {
  return /^\/public(\/|$)/.test(pathname)
}
