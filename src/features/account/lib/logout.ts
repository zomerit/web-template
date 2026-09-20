import { apiLogout } from '@/api'
import { STORAGE_KEY__TOKEN } from '@internal/constants'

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
 * When it can't answer (OIDC unconfigured, as in the dev bypass and preview builds, or the
 * api unreachable) we still clear the token and reload, so logging off at least ends *this*
 * browser's session.
 */
export async function logout() {
  let redirectUrl: string | undefined
  try {
    const { data } = await apiLogout()
    redirectUrl = data?.redirectUrl
  } catch {
    // Network failure — fall through to the local-only logout below.
  }

  localStorage.removeItem(STORAGE_KEY__TOKEN)
  window.location.href = redirectUrl ?? '/'
}
