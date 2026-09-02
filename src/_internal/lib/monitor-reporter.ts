/**
 * Runtime error reporter (RFC 0060 §4.1 / EDD 0060 Task 6).
 *
 * When a deployed app crashes, its owner — non-technical by construction — otherwise finds
 * out when a customer calls. This posts the shape of the failure to Sapilon's monitor ingest,
 * where it dedupes into an incident, notifies, and gets AI-triaged.
 *
 * Deliberately not a third-party SDK: it has to survive template upgrades (`_internal` is
 * taken wholesale) and add ~zero bundle weight.
 *
 * **Shapes only, never contents.** Error type, message, and stack frames go; request bodies,
 * headers, params, and form values never do. The server scrubs again on the way in, but the
 * cheapest data to keep private is the data that never left the browser.
 */

/** Reports of the same failure within this window collapse into one. */
const DEDUPE_MS = 60_000
/** Hard per-session ceiling — a render loop must not burn the project's ingest quota. */
const MAX_PER_SESSION = 25
/** Frames past this depth rarely help and cost payload. */
const MAX_FRAMES = 12

type MonitorEnv = 'build' | 'rehearsal' | 'live'

type ReportInput = {
  errorType: string
  message: string
  stack?: string
  context?: Record<string, unknown>
}

type Config = {
  url: string
  key: string
  environment: MonitorEnv
  commitSha?: string
}

const seen = new Map<string, number>()
let sent = 0
let installed = false

/**
 * Reporting is off unless the build was given an ingest URL and key. Sapilon's own apps and
 * any local dev build therefore stay silent, which is what RFC 0060 §3 asks for ("not Sapilon
 * self-monitoring") and keeps a developer's console noise out of the owner's incident list.
 */
function readConfig(): Config | null {
  const env = import.meta.env as Record<string, string | undefined>
  const url = env.VITE_MONITOR_INGEST_URL
  const key = env.VITE_MONITOR_KEY
  if (!url || !key) return null
  const environment = env.VITE_MONITOR_ENV
  if (environment !== 'build' && environment !== 'rehearsal' && environment !== 'live') return null
  return { url, key, environment, commitSha: env.VITE_COMMIT_SHA }
}

/**
 * Top frames belonging to the app itself. Vendor frames are dropped because the server
 * fingerprints on the first three — keyed on `react-dom` internals, every unrelated crash in
 * the app would collapse into one incident.
 */
function extractFrames(stack: string | undefined): string[] {
  if (!stack) return []
  return stack
    .split('\n')
    .slice(1) // line 0 is "Name: message", not a frame
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at '))
    .filter((line) => !/node_modules|[/\\]vendor|chunk-[A-Za-z0-9]+\.js/.test(line))
    .slice(0, MAX_FRAMES)
}

/** Same failure, same bucket: type + message + where it came from. */
function dedupeKey(errorType: string, message: string, frames: string[]): string {
  return `${errorType}|${message}|${frames[0] ?? ''}`
}

function throttled(key: string): boolean {
  const now = Date.now()
  const last = seen.get(key)
  if (last !== undefined && now - last < DEDUPE_MS) return true
  seen.set(key, now)
  // The map only ever holds distinct live failures; bound it anyway so a crash loop that
  // varies its message can't grow it without limit.
  if (seen.size > 100) seen.clear()
  return false
}

/**
 * Fire-and-forget POST.
 *
 * The key rides in the query string and the body goes as `text/plain` so the request stays a
 * CORS *simple* request: no preflight, so it survives whatever origin allow-list the api is
 * configured with, and `sendBeacon` can carry it (that API cannot set headers) during the
 * pagehide that often follows a crash. The key is public and write-only by design (RFC §4.1),
 * so the query string costs nothing — it is not a credential.
 */
function post(config: Config, body: unknown): void {
  const payload = JSON.stringify(body)
  const url = `${config.url}${config.url.includes('?') ? '&' : '?'}k=${encodeURIComponent(config.key)}`
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' })
      if (navigator.sendBeacon(url, blob)) return
    }
    void fetch(url, {
      method: 'POST',
      body: payload,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      keepalive: true,
      mode: 'no-cors',
      credentials: 'omit',
    }).catch(() => {
      // The app is already broken; a failed report must not make it worse.
    })
  } catch {
    // Same.
  }
}

/** Report one failure. Silent when unconfigured, throttled, or over the session ceiling. */
function report(input: ReportInput): void {
  const config = readConfig()
  if (!config) return
  if (sent >= MAX_PER_SESSION) return

  const frames = extractFrames(input.stack)
  if (throttled(dedupeKey(input.errorType, input.message, frames))) return
  sent++

  post(config, {
    source: 'web',
    app: 'web',
    environment: config.environment,
    errorType: input.errorType.slice(0, 200),
    message: input.message.slice(0, 500),
    stack: input.stack?.slice(0, 8_000),
    frames,
    context: { route: `${window.location.pathname}${window.location.search}`, ...input.context },
    commitSha: config.commitSha,
  })
}

function describe(value: unknown): { errorType: string; message: string; stack?: string } {
  if (value instanceof Error || (value && typeof value === 'object' && 'message' in value && 'stack' in value)) {
    const err = value as Error
    return { errorType: err.name || 'Error', message: err.message || String(err), stack: err.stack }
  }
  return { errorType: 'Error', message: typeof value === 'string' ? value : 'Unknown error' }
}

/**
 * Report a render crash caught by the app's error boundary. The component stack rides along
 * as context — it names the component that broke, which a raw JS stack usually does not.
 */
export function reportBoundaryError(error: unknown, componentStack?: string): void {
  const described = describe(error)
  report({ ...described, context: componentStack ? { componentStack: componentStack.slice(0, 4_000) } : undefined })
}

/**
 * Install the global listeners. Called once from `bootstrap`; a no-op when the build carries
 * no ingest config, and safe to call twice.
 */
export function installMonitorReporter(): void {
  if (installed || typeof window === 'undefined' || !readConfig()) return
  installed = true

  window.addEventListener('error', (e) => {
    // Resource load failures (a 404'd image) fire here with no error object — not app crashes.
    if (!e.error) return
    report(describe(e.error))
  })

  window.addEventListener('unhandledrejection', (e) => {
    report(describe(e.reason))
  })
}
