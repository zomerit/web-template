import { kitMessages } from '@internal/lib'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { TextScaleProvider } from '@internal/contexts/TextScaleContext.tsx'
import { ThemeProvider } from '@internal/contexts/ThemeContext.tsx'
import { reportPreviewUser } from '@internal/lib/preview-bridge'
import { getDevUser, getFrameToken, isSignedOut } from '@internal/lib/session-token'
import { DevSignInPage } from './DevSignInPage'
import { requestAccounts, requestSignIn } from './request-sign-in'
import { resolveDevSignIn, usableDefaultEmail, withoutDevParams } from './resolve-dev-sign-in'
import type { DevAccount, DevRoleChoice, DevSignInApi, DevSignInResult } from './types'
import { untilApiAnswers } from './until-api-answers'

const LOADER_ID = 'app-loader'

/** Signed in: drop the dev params from the URL and tell the studio who this frame is. */
function signedIn(): DevSignInResult {
  cleanUrl()
  const user = getDevUser()
  if (user) reportPreviewUser(user)
  return 'signed-in'
}

function cleanUrl(): void {
  const clean = withoutDevParams(location.href)
  if (clean !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(history.state, '', clean)
}

type PageProps = {
  api: DevSignInApi
  defaultEmail?: string
  lastUsed?: string
  accounts?: DevAccount[]
  roleChoices?: DevRoleChoice[]
  accountsError?: string
  initialError?: string
}

/**
 * Shows the page in its own root, beside `#root` (which `bootstrap` mounts the app into next), and
 * resolves once someone has signed in. The boot loader steps aside while the page is up and comes
 * back for the app's own start.
 */
function showPage(props: PageProps): Promise<void> {
  return new Promise((resolve) => {
    const host = document.createElement('div')
    host.setAttribute('data-component', 'dev-sign-in-root')
    // Over the app's (still empty) `#root`, which fills the screen while the body doesn't scroll.
    host.style.cssText = 'position:fixed;inset:0;overflow-y:auto;z-index:50'
    document.body.appendChild(host)
    const loader = document.getElementById(LOADER_ID)
    const loaderDisplay = loader?.style.display ?? ''
    if (loader) loader.style.display = 'none'

    const root = createRoot(host)
    const done = () => {
      root.unmount()
      host.remove()
      if (loader) loader.style.display = loaderDisplay
      resolve()
    }

    root.render(
      <StrictMode>
        <ThemeProvider>
          <TextScaleProvider>
            <DevSignInPage {...props} onSignedIn={done} />
          </TextScaleProvider>
        </ThemeProvider>
      </StrictMode>
    )
  })
}

/**
 * Dev sign-in (RFC 0101): the Build Server's and local dev's stand-in for the identity provider.
 * Called by the app's `appInit` when `VITE_DEV_BYPASS_AUTH=true`. Resolves a session for this tab
 * or frame through `/auth/test` — from `?dev-as`, the remembered test user, a test driver, or the
 * page — and stores it with the token helpers. An api that isn't answering yet (starting, or
 * restarting after a change) is waited for; `unavailable` means none answered even then, and the
 * caller falls back to mock mode or reports it with `devSignInUnreachableMessage()`.
 */
export async function devSignIn(api: DevSignInApi, opts: { defaultEmail?: string } = {}): Promise<DevSignInResult> {
  const defaultEmail = usableDefaultEmail(opts.defaultEmail)
  const step = resolveDevSignIn({
    search: new URLSearchParams(location.search),
    token: getFrameToken(),
    devUser: getDevUser(),
    webdriver: navigator.webdriver === true,
    defaultEmail,
    signedOut: isSignedOut(),
  })

  if (step.kind === 'boot') {
    return signedIn()
  }

  let initialError: string | undefined
  if (step.kind === 'sign-in') {
    const outcome = await untilApiAnswers(() => requestSignIn(api, { email: step.email }))
    if (outcome.kind === 'ok') {
      return signedIn()
    }
    if (outcome.unreachable) return 'unavailable'
    initialError = kitMessages().devSignIn.signInFailed(step.email, outcome.message)
  }

  const listed = await untilApiAnswers(() => requestAccounts(api))
  if (listed.kind === 'failed' && listed.unreachable) return 'unavailable'

  await showPage({
    api,
    defaultEmail,
    lastUsed: getDevUser() ?? (step.kind === 'page' ? step.lastUsed : undefined),
    accounts: listed.kind === 'ok' ? listed.accounts : undefined,
    roleChoices: listed.kind === 'ok' ? listed.roleChoices : undefined,
    // An api from before `/auth/test/accounts` answers 404 — the page still offers You and New.
    accountsError: listed.kind === 'failed' ? listed.message : undefined,
    initialError,
  })
  return signedIn()
}
