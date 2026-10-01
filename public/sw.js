self.addEventListener('install', () => { /* wait — app decides when to activate */ })
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting()
})

// Notifications pushed by the api's `notify()` (RFC 0107) — they arrive while the app is closed or
// the screen is off. A notification with a tag replaces an earlier one with the same tag.
self.addEventListener('push', e => {
  let message = {}
  try {
    message = e.data ? e.data.json() : {}
  } catch {
    message = { body: e.data ? e.data.text() : '' }
  }
  e.waitUntil(
    self.registration.showNotification(message.title || self.location.hostname, {
      body: message.body || '',
      tag: message.tag,
      renotify: Boolean(message.tag),
      requireInteraction: Boolean(message.requireInteraction),
      icon: '/android-chrome-192x192.png',
      badge: '/favicon-32x32.png',
      data: { url: message.url || '/' },
    })
  )
})

// Tapping a notification brings an open window of the app forward on its page, or opens one.
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
      const open = windows.find(w => new URL(w.url).origin === self.location.origin)
      if (open) return open.focus().then(w => (w && 'navigate' in w ? w.navigate(url) : w))
      return self.clients.openWindow(url)
    })
  )
})
