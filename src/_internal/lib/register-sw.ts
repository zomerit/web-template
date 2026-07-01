export function registerSW() {
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', async () => {
    const reg = await navigator.serviceWorker.register('/sw.js').catch(() => null)
    if (!reg) return

    const notify = (sw: ServiceWorker) => {
      sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) {
          window.dispatchEvent(new CustomEvent('sw:update', { detail: { sw } }))
        }
      })
    }

    if (reg.installing) notify(reg.installing)
    reg.addEventListener('updatefound', () => {
      if (reg.installing) notify(reg.installing)
    })
  })
}
