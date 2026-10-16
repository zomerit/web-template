/**
 * The web side of the iOS app's bridge (contract 2, RFC 0135 §6; contract 1 was RFC 0094).
 *
 * When the app runs inside the project's iOS app, the shell injects `window.sapilonNative` at
 * document start — on the web host only. Every helper here checks for it first and does the
 * browser thing (or nothing) without it, so **a web app that ignores the shell is a correct web
 * app**: the same build serves Safari, the home screen and the shell.
 *
 * Feature code uses these helpers, never `window.sapilonNative` directly.
 */

export type HapticKind = 'light' | 'medium' | 'heavy' | 'soft' | 'rigid' | 'selection' | 'success' | 'warning' | 'error'

/** What the shell tells the page: the app came to the front or left it, a link opened the app. */
export type NativeEvent = 'appState' | 'openUrl'

/**
 * How a native sign-in ended: `cookie` — the app's own sign-in screen put the refresh cookie in
 * this page's cookie store, so `/auth/refresh` turns it into a session; `callbackUrl` — the system
 * sheet returned the provider's callback for this tab to load (RFC 0094).
 */
export type NativeSignIn = { session: 'cookie' } | { callbackUrl: string }

export type NativeInfo = {
  platform: 'ios'
  version: string
  methods: string[]
  appVersion: string
  build: string
  webHost: string
  /** Where this copy of the app came from — TestFlight builds report Apple's sandbox. */
  channel: 'app-store' | 'testflight' | 'development'
}

type NativeShell = {
  platform: 'ios'
  version: string
  methods?: string[]
  call(method: string, params?: object): Promise<unknown>
  on?(event: string, handler: (detail: unknown) => void): () => void
}

declare global {
  interface Window {
    sapilonNative?: unknown
  }
}

/** The injected bridge when its shape is right, else `null` (a browser, or something else's global). */
function shell(): NativeShell | null {
  if (typeof window === 'undefined') return null
  const candidate = window.sapilonNative as Partial<NativeShell> | undefined
  if (!candidate || typeof candidate !== 'object') return null
  if (candidate.platform !== 'ios' || typeof candidate.version !== 'string' || typeof candidate.call !== 'function') {
    return null
  }
  return candidate as NativeShell
}

/** True inside the project's iOS app. */
export function isNativeShell(): boolean {
  return shell() !== null
}

/** The bridge contract the shell speaks — 0 outside it. */
export function nativeVersion(): number {
  return Number(shell()?.version) || 0
}

/** Calls a method and forgets it: a no-op in a browser, and a failure is never the caller's problem. */
function fire(method: string, params?: object): void {
  shell()
    ?.call(method, params)
    .catch(() => {})
}

/** Contract 1 shells know six kinds; the newer ones fall back to their nearest. */
const V1_FALLBACK: Partial<Record<HapticKind, HapticKind>> = { soft: 'light', rigid: 'medium', selection: 'light' }
const HAPTIC_GAP_MS = 50
let lastHapticAt = 0

/**
 * A haptic tap (RFC 0135 §6.2) — for a state change the person caused, never decoration. Calls
 * closer than 50 ms apart collapse into the first: one gesture, one tap.
 */
export function haptic(kind: HapticKind, now = Date.now()): void {
  const native = shell()
  if (!native) return
  if (now - lastHapticAt < HAPTIC_GAP_MS && now >= lastHapticAt) return
  lastHapticAt = now
  const sent = nativeVersion() >= 2 ? kind : (V1_FALLBACK[kind] ?? kind)
  native.call('haptic', { kind: sent }).catch(() => {})
}

/** Tests only — forget the last haptic's time. */
export function resetHapticThrottle(): void {
  lastHapticAt = 0
}

/**
 * Opens a URL outside the app — Safari, Mail, Phone — for a link the page wants out of the shell (a
 * PDF, a store link). In a browser it opens a new tab.
 */
export function openExternal(url: string): void {
  const native = shell()
  if (native) {
    native.call('openExternal', { url }).catch(() => window.open(url, '_blank', 'noopener'))
    return
  }
  window.open(url, '_blank', 'noopener')
}

/** What the shell is, or `null` outside it (or on a shell too old to say). */
export async function nativeInfo(): Promise<NativeInfo | null> {
  const native = shell()
  if (!native) return null
  try {
    const info = (await native.call('info')) as Partial<NativeInfo> | null
    if (!info || typeof info !== 'object') return null
    return {
      platform: 'ios',
      version: String(info.version ?? native.version),
      methods: Array.isArray(info.methods) ? info.methods : (native.methods ?? []),
      appVersion: String(info.appVersion ?? ''),
      build: String(info.build ?? ''),
      webHost: String(info.webHost ?? ''),
      channel: info.channel === 'app-store' || info.channel === 'testflight' ? info.channel : 'development',
    }
  } catch {
    return null
  }
}

/**
 * Shares a link or text: the system share sheet in the app, the Web Share sheet where the browser
 * has one, else the URL (or text) copied to the clipboard. Resolves `true` when something was
 * shared, `false` when the person cancelled or only a copy was possible.
 */
export async function share(data: { url?: string; text?: string; title?: string }): Promise<boolean> {
  const native = shell()
  if (native && nativeVersion() >= 2) {
    try {
      const result = (await native.call('share', data)) as { completed?: unknown } | null
      return result?.completed === true
    } catch {
      // An older or failing shell: fall through to the browser's ways.
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(data)
      return true
    } catch {
      return false
    }
  }
  const copy = data.url ?? data.text
  if (copy && typeof navigator !== 'undefined') await navigator.clipboard?.writeText(copy).catch(() => {})
  return false
}

/** Asks iOS to show its App Store rating prompt. The system decides whether it appears; a no-op elsewhere. */
export function requestAppReview(): void {
  if (nativeVersion() >= 2) fire('requestReview')
}

/**
 * Listens to the shell: `appState` (`{ state: 'active' | 'background' }`) and `openUrl` (`{ url }`, a
 * link that opened the app while it ran — routed by the page, without a reload). Returns the
 * unsubscribe; a no-op outside the shell.
 */
export function onNative(event: NativeEvent, handler: (detail: unknown) => void): () => void {
  const native = shell()
  if (!native || typeof native.on !== 'function') return () => {}
  return native.on(event, handler)
}

/**
 * Hands sign-in to the app. Resolves to how it ended (`NativeSignIn`), or `null` meaning "carry on
 * in the page": outside the shell, on an older shell, or when the shell could not do it.
 */
export async function signInNatively(authorizeUrl: string): Promise<NativeSignIn | null> {
  const native = shell()
  if (!native) return null
  try {
    const result = (await native.call('signIn', { authorizeUrl })) as {
      callbackUrl?: unknown
      session?: unknown
    } | null
    if (result?.session === 'cookie') return { session: 'cookie' }
    return typeof result?.callbackUrl === 'string' ? { callbackUrl: result.callbackUrl } : null
  } catch {
    return null
  }
}

/**
 * Tells the shell this page speaks contract 2 and will report `ready` or ask for `signIn` — so it
 * keeps its launch screen up meanwhile instead of showing the boot loader. Called first thing at boot.
 */
export function notifyNativeBooting(): void {
  if (nativeVersion() >= 2) fire('booting')
}

/** The app is signed in and on screen: the shell reveals the web view. */
export function notifyNativeReady(): void {
  if (nativeVersion() >= 2) fire('ready')
}

/** The session ended (log off): the shell clears this site's data and shows its sign-in screen. */
export function notifyNativeSignedOut(): void {
  if (nativeVersion() >= 2) fire('signedOut')
}
