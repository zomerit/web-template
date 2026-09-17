import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from '@internal/contexts/ThemeContext.tsx'
import { TextScaleProvider } from '@internal/contexts/TextScaleContext.tsx'
import {
  installAppViewport,
  installMonitorReporter,
  installPreviewBridge,
  installVersionCheck,
  installWarmupOnResume,
  onRenderError,
  registerSW,
  reportBoundaryError,
  reportPreviewAlive,
  reportPreviewCrash,
  subscribeWaking,
} from '@internal/lib'
import { WarmupIndicator } from '@internal/ui/WarmupIndicator'
import pkg from '../../package.json'

// Boot is a single blocking wait on appInit, so a server starting up reads as a spinner that
// never ends. Past this delay the loader says why.
const BOOT_WAKING_DELAY_MS = 1500

interface BootstrapOptions {
  App: React.ComponentType
  // Return false to abort mounting silently (use for redirect-and-stop flows).
  // Throw to abort with a fatal error UI.
  appInit?: () => Promise<boolean | void>
  // Read once at mount time (after appInit resolves) — lets an app prefix every route
  // with a path segment it only knows once boot has resolved (e.g. a project key).
  getBasename?: () => string
}

export function bootstrap({ App, appInit, getBasename }: BootstrapOptions): void {
  // First thing in the boot sequence: from here on every console call and uncaught error
  // reaches the studio's preview Console. Inert outside the preview iframe.
  installPreviewBridge()
  // The deployed-app counterpart: crashes are reported to the platform's monitor as incidents.
  // Inert unless the build carries an ingest URL + key (so never in a local dev build).
  installMonitorReporter()
  // Render crashes caught by the error boundary reach the same two channels: the preview's
  // crash signal (and its all-clear once React recovers), and the deployed app's incident report.
  onRenderError({ crashed: reportPreviewCrash, recovered: reportPreviewAlive })
  onRenderError({ crashed: reportBoundaryError })
  installAppViewport()
  // Pings the api when the user returns to a long-idle tab, so a scaled-down server starts waking.
  installWarmupOnResume()
  console.debug('Version :', pkg.version)
  const loader = document.getElementById('app-loader')

  // Shown once and left up until boot ends — boot's later calls are fast once the first has
  // answered, and taking the message down between them would only make it flicker.
  const stopBootWaking = subscribeWaking(
    (visible) => {
      if (!visible || !loader || loader.querySelector('.loader-message')) return
      const message = document.createElement('div')
      message.className = 'loader-message'
      message.setAttribute('role', 'status')
      message.textContent = 'Starting up the server…'
      loader.append(message)
    },
    { showDelayMs: BOOT_WAKING_DELAY_MS, minVisibleMs: 0 }
  )

  function mount() {
    stopBootWaking()
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ThemeProvider>
          <TextScaleProvider>
            <BrowserRouter basename={getBasename?.()}>
              <App />
            </BrowserRouter>
            <WarmupIndicator />
          </TextScaleProvider>
        </ThemeProvider>
      </StrictMode>
    )
    loader?.classList.add('hidden')
    setTimeout(() => loader?.remove(), 300)
  }

  function showFatalError(err: unknown) {
    stopBootWaking()
    if (!loader) return
    const msg = err instanceof Error ? err.message : 'Startup failed.'
    loader.innerHTML = `
      <div style="text-align:center;font-family:system-ui,sans-serif;max-width:360px;padding:24px">
        <div style="font-size:15px;font-weight:600;margin-bottom:8px;color:#ef4444">Failed to load</div>
        <div data-part="message" style="font-size:13px;color:#888;margin-bottom:20px"></div>
        <button type="button" data-part="retry" style="font-family:inherit;font-size:13px;font-weight:500;padding:8px 20px;border-radius:8px;background:#3b82f6;color:#fff;border:none;cursor:pointer">
          Try again
        </button>
      </div>
    `

    // The message can carry api response text, so it goes in as text and never as markup.
    const messageEl = loader.querySelector('[data-part="message"]')
    if (messageEl) messageEl.textContent = msg

    // Reload, so boot re-runs on the URL the user is actually on. The old `<a href="/">` threw
    // the route away, and inside an embedded preview pane a hard navigation to another path can
    // be swallowed entirely — leaving a retry button that visibly does nothing.
    loader.querySelector('[data-part="retry"]')?.addEventListener('click', () => window.location.reload())
  }

  registerSW()
  // Tells an open tab when a newer build has been published. Inert in dev.
  installVersionCheck()

  const ready = appInit ? appInit() : Promise.resolve()

  ready
    .then((result) => {
      if (result !== false) mount()
    })
    .catch((err) => {
      console.error('[bootstrap]', err)
      showFatalError(err)
    })
}
