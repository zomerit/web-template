self.addEventListener('install', () => { /* wait — app decides when to activate */ })
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting()
})
