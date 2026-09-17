// The worker caches nothing and never changes between builds, so it can't tell the app about a
// new publish; `installVersionCheck` does that.
export function registerSW() {
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => null)
  })
}
