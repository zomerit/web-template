/**
 * Portrait-only on phones.
 *
 * The app's shell has one phone form (the bottom nav bar, the sidebar as a drawer or a screen,
 * the Aside as a sheet) and it is drawn for an upright screen: laid on its side, a phone gives
 * the shell ~400px of height, which the two fixed bars alone nearly fill. Every app manifest
 * already asks for `"orientation": "portrait"`, and the iOS shell pins the iPhone the same way
 * — but a **browser tab** honours neither, so the web app needs its own answer.
 *
 * Two parts, in order of preference:
 *   1. `lockPortrait()` — the real lock, where the browser grants it (Android Chrome, once the
 *      page is installed or fullscreen). Nothing else happens, the user never sees a rotation.
 *   2. `PHONE_LANDSCAPE_QUERY` + `OrientationGate` — the fallback for every browser that refuses
 *      (all of iOS, and any plain tab): the page covers itself and asks for the phone back.
 *
 * Tablets and laptops are deliberately untouched: the query needs a *short* viewport **and** a
 * coarse pointer, so an iPad in landscape (820px tall) and a small laptop window both fall
 * outside it. 600px is the kit's own `heightClass` boundary (`use-layout-class.ts`) — every
 * phone in landscape is under it, every tablet over it.
 */

export const PHONE_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 600px) and (pointer: coarse)'

type OrientationLock = { lock?: (orientation: 'portrait') => Promise<void> }

/** True while a phone-sized screen is on its side. False anywhere `matchMedia` is unavailable. */
export function isPhoneLandscape(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(PHONE_LANDSCAPE_QUERY).matches
}

/**
 * Ask the browser to pin the screen to portrait — best effort, and silent when refused.
 *
 * The Screen Orientation API only grants a lock to an installed or fullscreen page, and iOS does
 * not implement it at all, so a rejection here is the normal case rather than an error: it is
 * exactly when `OrientationGate` takes over. Called once from `bootstrap`.
 */
export function lockPortrait(): void {
  if (typeof screen === 'undefined') return
  const orientation = screen.orientation as (ScreenOrientation & OrientationLock) | undefined
  try {
    orientation?.lock?.('portrait').catch(() => {})
  } catch {
    // Older WebKit throws synchronously instead of rejecting.
  }
}
