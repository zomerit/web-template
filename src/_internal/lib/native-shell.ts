/**
 * The web side of the iOS shell's bridge (contract version 1).
 *
 * When the app runs inside the project's iOS app, the shell injects `window.sapilonNative` at
 * document start — on the web host only. Every helper here checks for it first and does the
 * browser thing (or nothing) without it, so **a web app that ignores the shell is a correct web
 * app**: the same build serves Safari, the home screen and the shell.
 *
 * Feature code uses these helpers, never `window.sapilonNative` directly.
 */

export type HapticKind = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'

type NativeShell = {
  platform: 'ios'
  version: string
  call(method: string, params?: object): Promise<unknown>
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

/** A haptic tap. Fire-and-forget: a no-op in a browser, and a failure is never the caller's problem. */
export function haptic(kind: HapticKind): void {
  shell()
    ?.call('haptic', { kind })
    .catch(() => {})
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

/**
 * Hands sign-in to the system sheet. Resolves to the provider's callback URL (code and state —
 * never a token) for the page to load, or `null` meaning "carry on in the page": outside the shell,
 * when the owner cancels, when the shell cannot intercept the callback yet, or on an older shell.
 */
export async function signInNatively(authorizeUrl: string): Promise<{ callbackUrl: string } | null> {
  const native = shell()
  if (!native) return null
  try {
    const result = (await native.call('signIn', { authorizeUrl })) as { callbackUrl?: unknown } | null
    return typeof result?.callbackUrl === 'string' ? { callbackUrl: result.callbackUrl } : null
  } catch {
    return null
  }
}
