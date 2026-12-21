/**
 * Preview bridge — relays the app's console output and uncaught errors to the Zomerit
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

/**
 * React development-build warnings that say nothing about the project's own code.
 *
 * The preview is always React's *development* build — the Build Server runs each project
 * through its own `npm run dev`, and the bridge only installs in a dev or mock build anyway.
 * React reports these through `console.error`, so without this they arrive as errors: red in
 * the Console tab, counted by the unseen-error badge, and carrying an Investigate button that
 * hands the agent something no change to the project can fix.
 *
 * The bar for adding a pattern is high. It has to be un-actionable *in the project's code* —
 * React complaining about a dependency's internals, not about anything the user wrote or the
 * agent could change. Anything the user could act on stays an error, where it belongs.
 */
const DEV_NOISE_PATTERNS: RegExp[] = [
  // `flushSync` reached during render or commit. No Zomerit project calls `flushSync`; it
  // comes from Radix's `dispatchDiscreteCustomEvent`, which a Radix effect can reach while
  // React is still committing. React's own response is to skip the synchronous flush and
  // schedule the update normally, so the app behaves correctly either way.
  /^flushSync was called from inside a lifecycle method\b/,
]

/**
 * What level a message is really worth. Dev-build noise is relayed at `debug` rather than
 * dropped: still there for anyone who goes looking, dim, uncounted, and with no hand-off to
 * the agent. Only the loud levels are eligible — nothing quieter needs demoting.
 */
function relayLevel(level: Level, text: string): Level {
  if (level !== 'error' && level !== 'warn') return level
  return DEV_NOISE_PATTERNS.some((pattern) => pattern.test(text)) ? 'debug' : level
}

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
 * Whether this document is a Zomerit preview at all.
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
 * What a signal is telling the user about their app.
 *
 * `error` is a crash — the page is not usable. `warning` and `hint` are advisory: the page
 * works, but something about it is worth changing (a request storm on mount, a form with no
 * validation). They share one surface because they share one shape — something Zomerit
 * noticed about the screen you are looking at, with a one-click hand-off to the agent — and
 * because a user reads them the same way.
 */
export type PreviewSignalKind = 'error' | 'warning' | 'hint'

export type PreviewSignalInput = {
  kind: PreviewSignalKind
  /** Headline, in the user's language rather than a developer's. */
  title: string
  /** One supporting line: what specifically is wrong, or worth doing. */
  message: string
  /** For `error`, the constructor name. Absent on the advisory kinds. */
  errorType?: string
  stack?: string
  componentStack?: string
  /**
   * What to ask the agent when the user takes the action. The studio synthesises this for
   * crashes (it has the stack); a detector that knows better supplies its own.
   */
  prompt?: string
}

function trim(text: string | undefined): string | undefined {
  return text ? text.slice(0, MAX_TEXT) : undefined
}

function currentRoute(): string {
  return `${window.location.pathname}${window.location.search}`
}

function postToStudio(message: Record<string, unknown>): void {
  try {
    window.parent.postMessage(message, '*')
  } catch {
    // A detached parent, or a payload structured clone refused. Never let reporting a
    // problem become a second one.
  }
}

/**
 * Tell the studio something about the page the user is looking at.
 *
 * Separate from the console channel on purpose. A signal is not one more log line — it is
 * about the screen itself, and the studio turns it into a one-click hand-off to the agent,
 * so it needs the parts an agent can act on (route, error, component stack) as fields
 * rather than as prose in a console string. It is also deliberately outside the burst
 * limiter: the render loop that flooded the console is exactly the case where this one
 * message must get through.
 *
 * Not gated on `__sapilonPreviewBridge` — the legacy API-injected forwarder has no signal
 * channel, so this must still fire for projects that predate the in-app bridge.
 */
export function reportPreviewSignal(signal: PreviewSignalInput): void {
  if (!inPreview()) return
  postToStudio({
    __sapilonPreviewSignal: true,
    kind: signal.kind,
    title: signal.title.slice(0, MAX_TEXT),
    message: signal.message.slice(0, MAX_TEXT),
    errorType: signal.errorType,
    stack: trim(signal.stack),
    componentStack: trim(signal.componentStack),
    prompt: trim(signal.prompt),
    route: currentRoute(),
    ts: Date.now(),
  })
}

/**
 * The last crash the error boundary reported, so the promotion below can recognise React
 * re-throwing it. In development React rethrows an error a boundary already handled, which
 * reaches `window.onerror` a moment later — without this the same crash would raise a red
 * "stopped working" bar and then be replaced by an amber "something failed" one.
 */
let lastCrash = { message: '', ts: 0 }

/** A window error this soon after a boundary crash of the same message is that echo. */
const CRASH_ECHO_MS = 2000

/**
 * Floor on the gap between promoted signals. The signal channel deliberately sits outside the
 * console burst limiter, which is right for a crash (exactly one message, and it must land)
 * and wrong for these: a throw inside a render loop fires `window.onerror` thousands of times
 * a second, and every one of them would be a `postMessage` to the studio.
 */
const PROMOTE_MIN_INTERVAL_MS = 2000
let lastPromotedTs = 0

/** Report a render crash caught by the app's error boundary — the `error` signal. */
export function reportPreviewCrash(error: unknown, componentStack?: string): void {
  const err = isErrorLike(error) ? error : null
  const message = err?.message || formatArg(error) || 'The page crashed.'
  lastCrash = { message, ts: Date.now() }
  reportPreviewSignal({
    kind: 'error',
    title: 'This page stopped working',
    message,
    errorType: err?.name || 'Error',
    stack: err?.stack,
    componentStack,
  })
}

/**
 * Whether a throw means the module graph itself is broken rather than that some handler
 * failed.
 *
 * The distinction matters because the consequences are opposite. A throw from an event
 * handler leaves a working page; a module that will not link means the code the user is
 * looking at is not the code on disk — Vite keeps the last version that loaded and does not
 * reload, so the preview silently goes stale and every later edit lands on top of a graph
 * that is already broken. That deserves the red bar, and it deserves to say what actually
 * happened rather than "something failed".
 *
 * Matched on the message rather than the constructor. `SyntaxError` alone is far too wide —
 * `JSON.parse` on a bad response throws one, and answering that with a red bar and a prompt
 * about imports would be confidently wrong. The wordings differ per engine, so all three are
 * here: Chrome's "does not provide an export named", Firefox's "doesn't provide an export
 * named:", Safari's "Importing binding name ... is not found".
 */
const MODULE_FAILURE =
  /does(?: not|n't) provide an export named|Importing binding name .+ is not found|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Cannot use import statement outside a module|Failed to resolve (?:module specifier|import)|Cannot find module/i

function isModuleFailure(message: string): boolean {
  return MODULE_FAILURE.test(message)
}

/**
 * The ask behind a module failure's "Fix now".
 *
 * Deliberately not left to the studio's `buildSignalPrompt`, whose `error` branch describes a
 * React crash — the wrong story entirely for code that never ran. Its sibling for the
 * never-booted case lives in `preview-boot-guard.ts`, which cannot share this one: the guard
 * imports nothing on purpose, since an import is a way for it to break along with the app it
 * exists to report on.
 */
function buildModuleFailurePrompt(message: string, errorType: string | undefined, stack: string | undefined): string {
  const headline = `${errorType ?? 'Error'}: ${message}`
  // As in `formatArg`: a stack's first line already repeats "Name: message".
  const detail = !stack ? headline : stack.startsWith(headline) ? stack : `${headline}\n${stack}`
  return [
    'A change to the app failed to load in the preview, so the preview is still showing the',
    'version from before it.',
    '',
    detail,
    '',
    'This is a module-graph failure, not a runtime crash — something imports a name its module',
    'does not export, or a file that is not there. When the missing export is from a generated',
    'file (src/icons.ts, src/generated/), the generator has usually not been re-run.',
    '',
    'Fix the broken import, then confirm the preview picks the change up.',
  ].join('\n')
}

/**
 * Raise an uncaught error as a signal — the half of the error→fix loop the error boundary
 * cannot reach.
 *
 * A boundary only sees throws inside React's render tree. Anything thrown from an event
 * handler, a promise continuation, a timer, or a third-party library's own event loop —
 * a failed upload inserting a node, a websocket callback, an editor plugin — escapes to
 * `window.onerror` instead, and until now left the app visibly broken with the studio saying
 * nothing.
 *
 * `warning` rather than `error` for all but the module failures above, and that distinction is
 * the point. A boundary crash is proof the page is dead, so the red bar can say "This page
 * stopped working". For an ordinary uncaught throw all that is known is that *something threw*;
 * the page may be perfectly usable. Claiming a crash over a working page would spend the red
 * bar's credibility on false alarms, and the user would learn to ignore it — including the time
 * it is right.
 */
function promoteUncaught(message: string, errorType: string | undefined, stack: string | undefined): void {
  if (!message) return
  const now = Date.now()
  if (message === lastCrash.message && now - lastCrash.ts < CRASH_ECHO_MS) return
  if (now - lastPromotedTs < PROMOTE_MIN_INTERVAL_MS) return
  lastPromotedTs = now
  if (isModuleFailure(message)) {
    reportPreviewSignal({
      kind: 'error',
      title: "The latest change didn't load",
      message,
      errorType,
      stack,
      prompt: buildModuleFailurePrompt(message, errorType, stack),
    })
    return
  }
  reportPreviewSignal({
    kind: 'warning',
    title: 'Something on this page failed',
    message,
    errorType,
    stack,
  })
}

/**
 * Watch for the throws the boundary never sees.
 *
 * Installed separately from the console relay, and gated only on being in a preview: the
 * legacy API-injected forwarder sets `__sapilonPreviewBridge` and stands the relay down, but
 * it has no signal channel of its own, so gating this on the same flag would leave older
 * projects with no promotion at all.
 */
let signalsInstalled = false

function installSignalListeners(): void {
  if (!inPreview() || signalsInstalled) return
  signalsInstalled = true

  window.addEventListener('error', (e) => {
    if (isErrorLike(e.error)) {
      promoteUncaught(e.error.message, e.error.name, e.error.stack)
      return
    }
    // No error object usually means a resource that failed to load (an img, a script, a
    // stylesheet) or a cross-origin script with nothing readable. Neither is a throw in the
    // app's code, and neither belongs in a bar that offers to go fix something — so the one
    // exception is narrow on purpose: a module that would not link names the missing export
    // in `e.message`, which no resource failure and no opaque "Script error." ever does.
    if (e.message && isModuleFailure(e.message)) promoteUncaught(e.message, 'SyntaxError', undefined)
  })

  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason
    if (isErrorLike(reason)) {
      promoteUncaught(reason.message, reason.name, reason.stack)
      return
    }
    // A rejection carrying a plain value — `Promise.reject('nope')`, or a rejected fetch
    // wrapper. There is no stack to offer, but the value is still what went wrong.
    promoteUncaught(formatArg(reason), 'UnhandledRejection', undefined)
  })

  installHmrListeners()
}

/**
 * The slice of Vite's hot context this file uses. Named so the listeners can be installed
 * against a stand-in: `import.meta.hot` belongs to this module and cannot be replaced from a
 * test, and the payload handling below is the part worth covering.
 */
type HotContext = {
  on(
    event: 'vite:error',
    cb: (payload: { err?: { message: string; stack?: string; id?: string; frame?: string; plugin?: string } }) => void
  ): void
  on(event: 'vite:afterUpdate', cb: () => void): void
}

/**
 * Listen to Vite's own error channel.
 *
 * A *transform* failure — a syntax error, a plugin throwing, an import that will not resolve
 * — never reaches `window.onerror` at all: the module is never served, so there is nothing to
 * throw. Vite reports it over the HMR socket and paints its overlay inside the iframe, which
 * the studio cannot read across the origin. Without this the studio's only account of the
 * commonest failure in the edit loop is silence.
 *
 * `vite:afterUpdate` is the other half, and not optional: recovery from a build error is a
 * hot update, not a reload or a route change, so none of the existing all-clears fire and a
 * fixed error would leave its red bar sitting over a working app.
 *
 * `import.meta.hot` exists only in a dev server build, so this is inert everywhere else.
 */
export function installHmrListeners(hot: HotContext | undefined = import.meta.hot): void {
  if (!hot) return

  hot.on('vite:error', (payload) => {
    const err = payload?.err
    if (!err?.message) return
    reportPreviewSignal({
      kind: 'error',
      title: "The app didn't build",
      message: err.message,
      errorType: 'BuildError',
      // `id` names the file and `frame` shows the offending lines — between them the agent
      // can go straight there, which a JS stack from inside Vite's own client cannot offer.
      stack: [err.id, err.frame, err.stack].filter(Boolean).join('\n') || undefined,
      prompt: buildBuildErrorPrompt(err),
    })
  })

  hot.on('vite:afterUpdate', () => reportPreviewAlive())
}

/** The ask behind a build error's "Fix now". */
function buildBuildErrorPrompt(err: { message: string; id?: string; frame?: string; plugin?: string }): string {
  const where = [err.id ? `File: ${err.id}` : null, err.plugin ? `Reported by: ${err.plugin}` : null].filter(
    (line): line is string => line !== null
  )
  return [
    'The app failed to build, so the preview is showing the version from before the last',
    'change rather than the current code.',
    '',
    ...(where.length ? [...where, ''] : []),
    err.message,
    ...(err.frame ? ['', err.frame] : []),
    '',
    'Fix the build error, then confirm the preview picks the change up.',
  ].join('\n')
}

/**
 * Tell the studio the preview is rendering again.
 *
 * This is what keeps the studio's signal bar honest. Without it the bar clears only when the
 * user clicks Dismiss or Refresh — so the *common* path, where the agent fixes the bug and
 * Vite hot-reloads the page back to health, leaves a red bar sitting over a working app.
 * Sent on boot, on every route change, and by the error boundary when React resets it; the
 * studio drops any signal older than the moment this arrives.
 */
export function reportPreviewAlive(): void {
  if (!inPreview()) return
  postToStudio({ __sapilonPreviewAlive: true, route: currentRoute(), ts: Date.now() })
}

/**
 * Tell the studio which test user this frame is signed in as (RFC 0101 §6.5) — dev sign-in only.
 * `frame` is the iframe's name, so a side-by-side preview can tell its two frames apart.
 */
export function reportPreviewUser(email: string): void {
  if (!inPreview()) return
  postToStudio({ __sapilonPreviewUser: true, email, frame: window.name, ts: Date.now() })
}

/**
 * Wrap `console` and the global error events so the studio sees what the app sees.
 * Safe to call more than once — the second call is a no-op.
 */
export function installPreviewBridge(): void {
  // Before the guard below: the signal channel is independent of who wrapped `console`.
  installSignalListeners()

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

  function relay(reportedLevel: Level, text: string) {
    const level = relayLevel(reportedLevel, text)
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

  // Route changes are the other half of self-clearing: a signal about the page the user has
  // just left is stale by definition. Only a real path change counts — routers call
  // `replaceState` for things that are not navigations (query sync, scroll restoration).
  let lastPath = window.location.pathname
  function aliveOnNavigation() {
    if (window.location.pathname === lastPath) return
    lastPath = window.location.pathname
    reportPreviewAlive()
  }
  for (const name of ['pushState', 'replaceState'] as const) {
    const original = history[name]
    history[name] = function patched(this: History, ...args: Parameters<History['pushState']>) {
      // After the router commits the URL, so `location.pathname` is already the new one.
      original.apply(this, args)
      aliveOnNavigation()
    }
  }
  window.addEventListener('popstate', aliveOnNavigation)
  window.addEventListener('hashchange', aliveOnNavigation)

  // Boot counts as alive: a full reload after a fix lands here.
  reportPreviewAlive()
}
