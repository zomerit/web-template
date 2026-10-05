import { BASE_URL, withBase } from './base-url'

// The worker caches nothing and never changes between builds, so it can't tell the app about a
// new publish; `installVersionCheck` does that.
//
// RFC 0117 — registered at the app's own path, with that path as its scope: the most specific scope
// controls a page, so the home app's worker at `/` never handles `/studio/*` while studio registers
// its own.
export function registerSW() {
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker.register(withBase('sw.js'), { scope: BASE_URL }).catch(() => null)
  })
}
