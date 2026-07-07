import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from '@internal/contexts/ThemeContext.tsx'
import { TextScaleProvider } from '@internal/contexts/TextScaleContext.tsx'
import { registerSW } from '@internal/lib'
import pkg from '../../package.json'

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
  console.debug('Version :', pkg.version)
  const loader = document.getElementById('app-loader')

  function mount() {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ThemeProvider>
          <TextScaleProvider>
            <BrowserRouter basename={getBasename?.()}>
              <App />
            </BrowserRouter>
          </TextScaleProvider>
        </ThemeProvider>
      </StrictMode>
    )
    loader?.classList.add('hidden')
    setTimeout(() => loader?.remove(), 300)
  }

  function showFatalError(err: unknown) {
    if (!loader) return
    const msg = err instanceof Error ? err.message : 'Startup failed.'
    loader.innerHTML = `
      <div style="text-align:center;font-family:system-ui,sans-serif;max-width:360px;padding:24px">
        <div style="font-size:15px;font-weight:600;margin-bottom:8px;color:#ef4444">Failed to load</div>
        <div style="font-size:13px;color:#888;margin-bottom:20px">${msg}</div>
        <a href="/" style="display:inline-block;font-size:13px;font-weight:500;padding:8px 20px;border-radius:8px;background:#3b82f6;color:#fff;text-decoration:none">
          Try again
        </a>
      </div>
    `
  }

  registerSW()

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
