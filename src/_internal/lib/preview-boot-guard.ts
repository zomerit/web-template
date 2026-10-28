/**
 * Boot guard — the half of the preview's error→fix loop that has to run when the app's own
 * code never does.
 *
 * `installPreviewBridge()` is called from `bootstrap()`, which is only reached through
 * `main.tsx`'s static import graph. That covers every failure *after* the app starts and
 * none of the failures that stop it starting: a missing export, a file that no longer
 * exists, a transform error. In exactly those cases `main.tsx` never evaluates, so the
 * bridge never installs, nothing reaches the studio, and the `#app-loader` boot loader — which
 * only `mount()` removes — stays up for ever. The user sees an app that is "still loading",
 * and the only trace of the real error is in the browser's own devtools.
 *
 * So this file is injected as its **own** module script, ahead of `/src/main.tsx`
 * (`previewBootGuard()` in `_internal/scripts/preview-boot-guard-plugin.ts`). Two module
 * scripts are two independent graphs: this one imports nothing, so nothing the app can do
 * to itself can stop it loading, and document order guarantees its listeners are registered
 * before the app's first module is evaluated.
 *
 * It stands down the moment the bridge installs — from there the app can speak for itself.
 *
 * **Import nothing here.** An import is a way for this file to break along with the app it
 * is meant to report on.
 */

/**
 * How long the app gets to start before the spinner is treated as a lie.
 *
 * Generous on purpose: a cold dev server pre-bundling its dependencies for the first time
 * can take a while to serve `main.tsx`, and a preview that cries "didn't start" over a slow
 * boot would teach the user to ignore the bar. Nothing is lost by waiting — a false alarm
 * retires itself as soon as the app reports it is alive.
 */
const BOOT_DEADLINE_MS = 15_000

/** Matches the element `internalHtml()` injects and `bootstrap()`'s `mount()` removes. */
const LOADER_ID = 'app-loader'

/** Same cap the bridge uses; a bundler stack can run to tens of kilobytes. */
const MAX_TEXT = 4000

/** Whether this document is a framed preview at all. Outside one the guard is inert. */
function framed(): boolean {
  return typeof window !== 'undefined' && window.parent !== window
}

/**
 * Whether the app's own reporting is up. `installPreviewBridge()` sets this as the first
 * thing `bootstrap()` does — before `appInit`, before the first render — so it is the
 * earliest honest answer to "did the module graph evaluate at all?".
 */
function booted(): boolean {
  return window.__sapilonPreviewBridge === true
}

function trim(text: string): string {
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text
}

function post(message: Record<string, unknown>): void {
  try {
    window.parent.postMessage(message, '*')
  } catch {
    // A detached parent, or a payload structured clone refused. Never let reporting a
    // problem become a second one.
  }
}

/** What stopped the app starting, as far as the guard can tell. */
export type BootFailure = {
  message: string
  errorType?: string
  stack?: string
  /** `file:line:col` from the error event, when the error object carried no stack. */
  where?: string
}

/**
 * The ask behind the bar's "Fix now".
 *
 * Written here rather than left to the studio's `buildSignalPrompt`, whose `error` branch is
 * about a React crash ("the page crashed and showed Something went wrong"). This is a
 * different animal and needs to say so: nothing rendered, nothing crashed, the code never
 * ran. Naming the shape of the failure is most of the fix — a stale generated file is far and
 * away the commonest cause, and it is invisible from the error alone.
 */
export function buildBootPrompt(failure: BootFailure | null): string {
  if (!failure) {
    return [
      `The preview never started: ${Math.round(BOOT_DEADLINE_MS / 1000)} seconds after the page loaded the app's`,
      'JavaScript still had not run, so the preview is stuck on its loading spinner. No error',
      'reached the browser at all.',
      '',
      'Check the dev server output for a build or transform error, and check that src/main.tsx',
      'and everything it imports can load. Then confirm the app boots.',
    ].join('\n')
  }

  const headline = `${failure.errorType ?? 'Error'}: ${failure.message}`
  // A stack's first line already repeats "Name: message", so printing both says it twice — and
  // a module instantiation error's "stack" is often only that line, with no frames at all.
  const detail = failure.stack?.startsWith(headline)
    ? failure.stack
    : failure.stack
      ? `${headline}\n${failure.stack}`
      : failure.where
        ? `${headline}\n    at ${failure.where}`
        : headline

  return [
    "The preview never started. The app's JavaScript failed before it could run, so the",
    'preview is stuck on its loading spinner and nothing rendered.',
    '',
    detail,
    '',
    'This is a module-graph failure, not a runtime crash — something imports a name its module',
    'does not export, or a file that is not there. When the missing export is from a generated',
    'file (src/icons.ts, src/generated/), the generator has usually not been re-run.',
    '',
    'Find the broken import, fix it, and confirm the app boots.',
  ].join('\n')
}

/**
 * Replace the spinner with what actually happened.
 *
 * The studio's signal bar is the main channel, but the pane itself must stop claiming to
 * load: a spinner that never resolves is the single most confusing thing this failure does,
 * and it is what the user is looking at.
 */
function showFailure(failure: BootFailure | null): void {
  const loader = document.getElementById(LOADER_ID)
  if (!loader) return
  loader.innerHTML = `
    <div style="text-align:center;font-family:system-ui,sans-serif;max-width:380px;padding:24px">
      <div style="font-size:15px;font-weight:600;margin-bottom:8px;color:#ef4444">The app didn't start</div>
      <div data-part="message" style="font-size:13px;color:#888;margin-bottom:20px;word-break:break-word"></div>
      <button type="button" data-part="retry" style="font-family:inherit;font-size:13px;font-weight:500;padding:8px 20px;border-radius:8px;background:var(--color-primary,#2563eb);color:var(--color-primary-foreground,#fff);border:none;cursor:pointer">
        Try again
      </button>
    </div>
  `
  // The message is error text from the app's own source; it goes in as text, never as markup.
  const messageEl = loader.querySelector('[data-part="message"]')
  if (messageEl) {
    messageEl.textContent = failure
      ? `${failure.errorType ?? 'Error'}: ${failure.message}`
      : 'Its code never ran. Check the dev server for a build error.'
  }
  loader.querySelector('[data-part="retry"]')?.addEventListener('click', () => window.location.reload())
}

/** Reports the failure to the studio and to the pane. */
function report(failure: BootFailure | null): void {
  const ts = Date.now()
  const route = `${window.location.pathname}${window.location.search}`

  post({
    __sapilonPreviewSignal: true,
    kind: 'error',
    title: "The app didn't start",
    message: failure ? trim(failure.message) : 'Its code never ran, and no error was reported.',
    errorType: failure?.errorType ?? 'BootFailure',
    stack: failure?.stack ? trim(failure.stack) : undefined,
    prompt: trim(buildBootPrompt(failure)),
    route,
    ts,
  })

  // Also as a console line: the Console tab is where a user who has dismissed the bar, or who
  // arrived after it cleared, goes looking — and on this path the bridge's relay never ran, so
  // without this the tab is empty for the one failure it most needs to show.
  post({
    __sapilonConsole: true,
    level: 'error',
    text: failure
      ? trim(`${failure.errorType ?? 'Error'}: ${failure.message}${failure.where ? ` (${failure.where})` : ''}`)
      : 'The app did not start: its code never ran.',
    ts,
  })

  showFailure(failure)
}

/**
 * Watch the window between the first byte and `installPreviewBridge()`.
 *
 * Two triggers, because the two failures look different from here. A broken import reports
 * itself — a module instantiation error reaches `window.onerror` with the missing name in it,
 * and there is no reason to wait out the deadline before saying so. A dev server that dies
 * mid-transform, or an HTML response that never carries the app at all, reports nothing; only
 * the deadline catches that.
 */
export function installBootGuard(): () => void {
  if (!framed()) return () => {}

  // Scoped to the install rather than the module, so the guard speaks once per document and a
  // cascade of link errors — one per importer of the module that would not link — raises one
  // bar rather than a dozen. In the app there is exactly one install, at the bottom of this
  // file; in a test each install is its own guard with its own state.
  let reported = false

  function reportOnce(failure: BootFailure | null): void {
    if (reported || booted()) return
    reported = true
    report(failure)
  }

  function onError(e: ErrorEvent): void {
    // Once the app is up it speaks for itself, and `promoteUncaught` in the bridge is a better
    // judge of a throw from a live page than the guard is.
    if (booted()) return
    // Resource load failures (an img, a stylesheet) do not bubble, so anything arriving here is
    // an uncaught exception — but a cross-origin script yields neither an error nor a message,
    // and blaming boot for that would be a guess.
    const err: Error | null = e.error instanceof Error ? e.error : null
    const message = err?.message || e.message
    if (!message) return
    reportOnce({
      message,
      errorType: err?.name || 'Error',
      stack: err?.stack,
      where: e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : undefined,
    })
  }

  window.addEventListener('error', onError)
  const deadline = window.setTimeout(() => reportOnce(null), BOOT_DEADLINE_MS)

  /**
   * Recover by reloading once the code changes.
   *
   * This is the half of the loop that makes the bar honest, and it cannot be done the usual
   * way. Vite's normal recovery is a hot update applied to a running app; after a failed boot
   * there is no running app — no React tree to patch, no `hot.accept` chain, nothing that
   * consumes the update — so the preview stays dead through the fix and every edit after it,
   * until somebody thinks to press Refresh. From here a file change is unambiguous: the page
   * is known dead, so whatever just changed is the fix arriving, and there is nothing to lose
   * by starting over.
   *
   * Gated on having already reported, so a slow first boot is never interrupted mid-flight.
   */
  // Feature-detected rather than truth-tested: `import.meta.hot` is defined by more than the
  // dev client (a test runner's module loader defines its own, with a different shape), and
  // this is the one place in the file that could navigate the page.
  const viteHot = import.meta.hot
  const hot = typeof viteHot?.on === 'function' && typeof viteHot?.off === 'function' ? viteHot : undefined
  const retry = () => {
    if (!reported || booted()) return
    window.location.reload()
  }
  hot?.on('vite:afterUpdate', retry)

  return () => {
    window.removeEventListener('error', onError)
    window.clearTimeout(deadline)
    hot?.off('vite:afterUpdate', retry)
  }
}

// Inert unless this document is a framed preview, which is what makes the file safe to import
// from a test: jsdom gives `window.parent === window`, so nothing installs until a test asks.
installBootGuard()
