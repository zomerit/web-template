import { getApiBase } from './session-refresh'
import { getToken, isServiceOn } from './session-token'

/**
 * The browser half of the Notifications service (RFC 0107): lets this device receive what the
 * api's `notify()` sends while the app is closed or the screen is off. The app's `public/sw.js`
 * shows each notification and opens its `url` on tap.
 *
 * Ask for permission from a user action (a switch, a button) with `Notification.requestPermission()`,
 * then call `enablePush()`. Call it again on each start while permission is granted: it refreshes the
 * device's registration and time zone, and re-subscribes if the server's key changed. Call
 * `disablePush()` on sign-out, so the next person on the device doesn't get the last one's notifications.
 */

export type PushSupport =
  /** This browser can take pushes. */
  | 'supported'
  /** iPhone/iPad Safari outside the Home Screen app — iOS gives Web Push to installed apps only. */
  | 'needs-install'
  /** No Web Push here at all. */
  | 'unsupported'
  /** The project has not turned the Notifications service on (RFC 0127), so there is nothing to opt in to. */
  | 'unavailable'

function isIos(): boolean {
  // iPadOS reports itself as a Mac; touch points tell it apart.
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** Whether notifications can reach this device while the app is closed or the screen is off. */
export function pushSupport(): PushSupport {
  if (!isServiceOn('notifications')) return 'unavailable'
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return 'unsupported'
  if ('PushManager' in window && typeof Notification !== 'undefined') return 'supported'
  return isIos() && !isStandalone() ? 'needs-install' : 'unsupported'
}

/** The VAPID key as the bytes `pushManager.subscribe` wants. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

/** The subscription's key as base64url, as the server stores it. */
function keyText(subscription: PushSubscription, name: PushEncryptionKeyName): string {
  const key = subscription.getKey(name)
  if (!key) return ''
  const base64 = btoa(String.fromCharCode(...new Uint8Array(key)))
  const padding = base64.indexOf('=')
  return (padding === -1 ? base64 : base64.slice(0, padding)).replace(/\+/g, '-').replace(/\//g, '_')
}

/** Whether `subscription` was made with `publicKey` — a key rotated on the server needs a new one. */
function sameKey(subscription: PushSubscription, publicKey: string): boolean {
  const current = subscription.options.applicationServerKey
  if (!current) return true
  const expected = keyBytes(publicKey)
  const actual = new Uint8Array(current)
  return actual.length === expected.length && actual.every((byte, i) => byte === expected[i])
}

/** Raw fetch, not the app's generated client: `_internal` can't import it. */
async function callApi(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken()
  return fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
}

/**
 * Subscribes this device to the signed-in account's notifications, or refreshes its subscription
 * and time zone. Needs notification permission already granted; returns whether the device is now
 * subscribed (false where push isn't set up on the server, or the browser can't).
 */
export async function enablePush(): Promise<boolean> {
  if (pushSupport() !== 'supported' || Notification.permission !== 'granted') return false
  try {
    const response = await callApi('/notifications/push-key')
    if (!response.ok) return false
    const { publicKey } = (await response.json()) as { publicKey: string | null }
    if (!publicKey) return false

    const registration = await navigator.serviceWorker.ready
    let subscription = await registration.pushManager.getSubscription()
    if (subscription && !sameKey(subscription, publicKey)) {
      await subscription.unsubscribe()
      subscription = null
    }
    subscription ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    })

    const saved = await callApi('/notifications/devices', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        keys: { p256dh: keyText(subscription, 'p256dh'), auth: keyText(subscription, 'auth') },
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    })
    return saved.ok
  } catch {
    return false
  }
}

/** Stops notifications to this device — on sign-out, so the next person on it doesn't get them. */
export async function disablePush(): Promise<void> {
  if (pushSupport() !== 'supported') return
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()
    if (!subscription) return
    await callApi('/notifications/devices/remove', {
      method: 'POST',
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    })
    await subscription.unsubscribe()
  } catch {
    // Signing out goes ahead; the server drops the device once another account registers it.
  }
}
