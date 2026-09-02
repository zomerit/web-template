/**
 * Preview bridge — relays the app's console output and uncaught errors to the Sapilon
 * studio while the app runs inside the preview iframe.
 *
 * The studio's preview pane is cross-origin, so the parent cannot read the iframe's
 * console directly. Instead the app posts each `console.*` call (plus uncaught errors
 * and unhandled rejections) as a `{ __sapilonConsole: true }` message, which the
 * Preview page's Console tab renders.
 *
 * This used to be injected into the *built* bundle by the API (`injectPreviewBypass` in
 * `build-web-preview.ts`), which left the Build-stage dev-server preview — the one users
 * actually spend their time in — with a permanently empty Console tab. Living in
 * `_internal` instead, it covers every preview path: dev server and built bundle, local
 * and cloud. The API-injected copy still runs first on the built path for projects that
 * predate this file; `__sapilonPreviewBridge` keeps the two from double-reporting.
 */

type Level = 'log' | 'info' | 'warn' | 'error' | 'debug'

const LEVELS: Level[] = ['log', 'info', 'warn', 'error', 'debug']

/** Longest single message relayed; longer ones are cut with a marker. */
const MAX_TEXT = 4000
/** Depth past which nested objects collapse to a placeholder rather than serialising. */
const MAX_DEPTH = 4
/** Burst cap — a render loop can emit thousands of lines a second; don't flood the parent. */
const BURST_WINDOW_MS = 1000
const BURST_LIMIT = 40

declare global {
  interface Window {
    /** Set by whichever bridge installed first, so the two never both wrap `console`. */
    __sapilonPreviewBridge?: boolean
  }
}

/**
 * Whether a value should be rendered as an error rather than JSON.
 *
 * `instanceof Error` alone is not enough: an error thrown across a realm boundary — from an
 * iframe, a worker, or a separately bundled copy of a library — has a different `Error`
 * constructor and fails the check, then serialises to a useless `{}`. That is precisely the
 * shape the studio needs to read, so brand-check and duck-type as well.
 */
function isErrorLike(value: unknown): value is Error {
  if (value instanceof Error) return true
  if (Object.prototype.toString.call(value) === '[object Error]') return true
  const v = value as { message?: unknown; stack?: unknown } | null
  return !!v && typeof v === 'object' && typeof v.message === 'string' && typeof v.stack === 'string'
}

/** Serialise one console argument without throwing on circular refs, getters, or Errors. */
function formatArg(value: unknown, depth = 0): string {
  if (typeof value === 'string') return value
  if (value === null) return 'null'
  if (value === undefined) return 'undefined'
  if (isErrorLike(value)) {
    // The stack already repeats "Name: message" on its first line.
    return value.stack || `${value.name}: ${value.message}`
  }
  const type = typeof value
  if (type === 'number' || type === 'boolean' || type === 'bigint' || type === 'symbol') return String(value)
  if (type === 'function') return `[Function ${(value as { name?: string }).name || 'anonymous'}]`
  if (depth >= MAX_DEPTH) return Array.isArray(value) ? '[Array]' : '[Object]'

  const seen = new WeakSet<object>()
  try {
    return JSON.stringify(value, function replacer(_key, val: unknown) {
      if (isErrorLike(val)) return val.message
      if (typeof val === 'bigint') return String(val)
      if (typeof val === 'object' && val !== null) {
        if (seen.has(val)) return '[Circular]'
        seen.add(val)
      }
      return val
    }) as string
  } catch {
    // A throwing getter or an exotic host object — fall back to whatever it prints as.
    try {
      return String(value)
    } catch {
      return '[Unserializable]'
    }
  }
}

function formatArgs(args: ArrayLike<unknown>): string {
  const text = Array.prototype.map.call(args, (a: unknown) => formatArg(a)).join(' ')
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}… (${text.length - MAX_TEXT} more chars)` : text
}

/**
 * Whether this document is a Sapilon preview at all.
 *
 * Gated on a preview build on purpose: `postMessage` has to target `'*'` (the app cannot
 * know the studio's origin), so a Live app that some other page framed would otherwise
 * hand its console — tokens, user data and all — to that page. A production build has
 * neither flag set, leaving the bridge inert.
 */
function inPreview(): boolean {
  if (typeof window === 'undefined' || window.parent === window) return false
  return import.meta.env.DEV === true || import.meta.env.VITE_MOCK === 'true'
}

/** As above, plus: stand down if the API-injected forwarder already wrapped `console`. */
function shouldInstall(): boolean {
  return inPreview() && !window.__sapilonPreviewBridge
}

/**
 * Report a render crash caught by the app's error boundary.
 *
 * Separate from the console channel on purpose. A crash is not one more log line — it is the
 * screen the user is looking at, and the studio turns it into a "Fix this" offer, so it needs
 * the parts an agent can act on (message, component stack, route) as fields rather than as
 * prose in a console string. It is also deliberately outside the burst limiter: the render
 * loop that flooded the console is exactly the case where this one message must get through.
 *
 * Not gated on `__sapilonPreviewBridge` — the legacy API-injected forwarder has no crash
 * channel, so this must still fire for projects that predate the in-app bridge.
 */
export function reportPreviewCrash(error: unknown, componentStack?: string): void {
  if (!inPreview()) return
  const err = isErrorLike(error) ? error : null
  try {
    window.parent.postMessage(
      {
        __sapilonPreviewCrash: true,
        message: (err?.message || formatArg(error) || 'The page crashed.').slice(0, MAX_TEXT),
        errorType: err?.name || 'Error',
        stack: err?.stack ? err.stack.slice(0, MAX_TEXT) : undefined,
        componentStack: componentStack ? componentStack.slice(0, MAX_TEXT) : undefined,
        route: `${window.location.pathname}${window.location.search}`,
        ts: Date.now(),
      },
      '*'
    )
  } catch {
    // Never let reporting a crash cause a second one.
  }
}

/**
 * Wrap `console` and the global error events so the studio sees what the app sees.
 * Safe to call more than once — the second call is a no-op.
 */
export function installPreviewBridge(): void {
  if (!shouldInstall()) return
  window.__sapilonPreviewBridge = true

  const parent = window.parent
  let windowStart = 0
  let sent = 0
  let dropped = 0

  function post(level: Level, text: string) {
    try {
      parent.postMessage({ __sapilonConsole: true, level, text, ts: Date.now() }, '*')
    } catch {
      // A detached or closed parent — nothing to do, and never break the app over it.
    }
  }

  function relay(level: Level, text: string) {
    const now = Date.now()
    if (now - windowStart > BURST_WINDOW_MS) {
      // Window rolled over: report anything the last one swallowed, then start fresh.
      const missed = dropped
      windowStart = now
      sent = 0
      dropped = 0
      if (missed > 0) post('warn', `[preview] ${missed} console message${missed === 1 ? '' : 's'} suppressed`)
    }
    if (sent >= BURST_LIMIT) {
      dropped++
      return
    }
    sent++
    post(level, text)
  }

  for (const level of LEVELS) {
    const original = console[level]
    console[level] = function patched(...args: unknown[]) {
      // Relay first, so a throwing original still reaches the studio.
      try {
        relay(level, formatArgs(args))
      } catch {
        // Never let instrumentation break the app's own logging.
      }
      if (original) original.apply(console, args)
    }
  }

  window.addEventListener('error', (e) => {
    if (isErrorLike(e.error) && e.error.stack) {
      // `e.message` reads "Uncaught Error: …" and the stack's first line repeats it. Take the
      // stack — it carries the frames, which beat `filename:lineno` for finding the cause.
      relay('error', `Uncaught ${e.error.stack}`)
      return
    }
    // No error object: a resource load failure (img/script/link) or a cross-origin script.
    const where = e.filename ? ` (${e.filename}:${e.lineno}:${e.colno})` : ''
    relay('error', `${e.message || 'Uncaught error'}${where}`)
  })

  window.addEventListener('unhandledrejection', (e) => {
    relay('error', `Unhandled rejection: ${formatArg(e.reason)}`)
  })
}
