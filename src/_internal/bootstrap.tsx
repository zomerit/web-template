import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { DirectionProvider } from '@radix-ui/react-direction'
import { applyDocumentLocale, directionOf, locale } from './lib/locale'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from '@internal/contexts/ThemeContext.tsx'
import { TextScaleProvider } from '@internal/contexts/TextScaleContext.tsx'
import {
  installAppViewport,
  installMonitorReporter,
  installPreviewBridge,
  installVersionCheck,
  lockPortrait,
  notifyNativeBooting,
  notifyNativeReady,
  installWarmupOnResume,
  onRenderError,
  registerSW,
  reportBoundaryError,
  reportPreviewAlive,
  reportPreviewCrash,
} from '@internal/lib'
import { baseRouterPath } from '@internal/lib/base-url'
import { BootLoaderGate } from '@internal/BootLoaderGate'
import { OrientationGate } from '@internal/ui/OrientationGate'
import { RehearsalMarker } from '@internal/ui/RehearsalMarker'
import { WarmupIndicator } from '@internal/ui/WarmupIndicator'
import pkg from '../../package.json'

// Dev sign-in's "signed in as" pill (RFC 0101). The flag is a build-time constant, so a production
// bundle drops the import along with the branch.
const DevUserBadge =
  import.meta.env.VITE_DEV_BYPASS_AUTH === 'true'
    ? lazy(() => import('./components/dev-sign-in/DevUserBadge').then((m) => ({ default: m.DevUserBadge })))
    : null

interface BootstrapOptions {
  App: React.ComponentType
  // Return false to abort mounting silently (use for redirect-and-stop flows).
  // Throw to abort with a fatal error UI.
  appInit?: () => Promise<boolean | void>
  // Read once at mount time (after appInit resolves) — lets an app prefix every route
  // with a path segment it only knows once boot has resolved (e.g. a project key). Relative to the
  // app's own mount (RFC 0117): `/p/acme` here is `/studio/p/acme` when the app is served at `/studio/`.
  getBasename?: () => string
}

export function bootstrap({ App, appInit, getBasename }: BootstrapOptions): void {
  // First thing in the boot sequence: from here on every console call and uncaught error
  // reaches the studio's preview Console. Inert outside the preview iframe.
  installPreviewBridge()
  // RFC 0135 §5.2 — tells the iOS app this page will report `ready` or ask for sign-in, so it keeps
  // its launch screen up meanwhile. Inert outside the app.
  notifyNativeBooting()
  // The deployed-app counterpart: crashes are reported to the platform's monitor as incidents.
  // Inert unless the build carries an ingest URL + key (so never in a local dev build).
  installMonitorReporter()
  // Render crashes caught by the error boundary reach the same two channels: the preview's
  // crash signal (and its all-clear once React recovers), and the deployed app's incident report.
  onRenderError({ crashed: reportPreviewCrash, recovered: reportPreviewAlive })
  onRenderError({ crashed: reportBoundaryError })
  installAppViewport()
  // The shell's compact form is drawn for an upright phone. Where the browser grants a real
  // orientation lock this is the whole story; everywhere else `<OrientationGate>` covers the app
  // until the phone comes back up.
  lockPortrait()
  // Pings the api when the user returns to a long-idle tab, so a scaled-down server starts waking.
  installWarmupOnResume()
  console.debug('Version :', pkg.version)
  const loader = document.getElementById('app-loader')

  function mount() {
    applyDocumentLocale()
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        {/* RFC 0151 §4.1 — Radix menus, selects and sliders follow the language's direction. */}
        <DirectionProvider dir={directionOf(locale)}>
          <ThemeProvider>
            <TextScaleProvider>
              <BrowserRouter basename={`${baseRouterPath()}${getBasename?.() ?? ''}` || undefined}>
                <App />
              </BrowserRouter>
              <WarmupIndicator />
              <RehearsalMarker />
              {DevUserBadge && (
                <Suspense fallback={null}>
                  <DevUserBadge />
                </Suspense>
              )}
              <OrientationGate />
              <BootLoaderGate />
            </TextScaleProvider>
          </ThemeProvider>
        </DirectionProvider>
      </StrictMode>
    )
  }

  function showFatalError(err: unknown) {
    if (!loader) return
    const msg = err instanceof Error ? err.message : 'Startup failed.'
    loader.innerHTML = `
      <div style="text-align:center;font-family:system-ui,sans-serif;max-width:360px;padding:24px">
        <div style="font-size:15px;font-weight:600;margin-bottom:8px;color:#ef4444">Failed to load</div>
        <div data-part="message" style="font-size:13px;color:#888;margin-bottom:20px"></div>
        <button type="button" data-part="retry" style="font-family:inherit;font-size:13px;font-weight:500;padding:8px 20px;border-radius:8px;background:var(--color-primary,#2563eb);color:var(--color-primary-foreground,#fff);border:none;cursor:pointer">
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
      if (result === false) return // on its way to sign-in
      mount()
      // RFC 0135 §5.2 — signed in and on screen: the iOS app reveals its web view.
      notifyNativeReady()
    })
    .catch((err) => {
      console.error('[bootstrap]', err)
      showFatalError(err)
    })
}
