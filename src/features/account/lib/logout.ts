import { apiLogout } from '@/api'
import { devSignOut, endSession } from '@internal/lib/session-token'

/**
 * Logs the current user off.
 *
 * Dropping the local token is not enough: the identity provider keeps its own session
 * cookie, so the sign-in that the next boot starts is answered silently and puts the user
 * straight back into the app — the page just blinks and nothing appears to happen.
 * `POST /auth/logout` returns the provider's end-session URL; following it ends that
 * session and lands on the sign-in page.
 *
 * The call goes out while the token is still in storage — the endpoint is authenticated.
 * When it can't answer (OIDC unconfigured, as in preview builds, or the api unreachable) we still
 * end the session and reload, so logging off at least ends *this* browser's session.
 *
 * Under dev sign-in (the Build Server preview, local dev) there is no provider session at all:
 * `devSignOut` ends the session and returns to the app's start, which shows the test-user page.
 */
export async function logout() {
  if (devSignOut()) return

  let redirectUrl: string | undefined
  try {
    const { data } = await apiLogout()
    redirectUrl = data?.redirectUrl
  } catch {
    // Network failure — fall through to the local-only logout below.
  }

  endSession()
  window.location.href = redirectUrl ?? '/'
}
