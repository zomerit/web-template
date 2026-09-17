import { StatusCodes } from 'http-status-codes'
import { STORAGE_KEY__TOKEN } from '../constants'

// When the last sign-in restart happened. A sign-in that immediately yields another rejected token
// (a server that can't verify what it signs) would otherwise bounce between the app and the login
// page forever — the second rejection inside this window is left to the page to report instead.
const RESTART_KEY = 'session-restarted-at'
const RESTART_WINDOW_MS = 60_000

/**
 * True when the api refused the bearer token this request carried — the token expired, or the
 * server's signing secret changed since it was issued. A 401 on a request that sent no token (the
 * login-callback exchange, a public route) is not a session problem and stays with the caller.
 */
export function isRejectedSession(response: Response, request: Request): boolean {
  return response.status === StatusCodes.UNAUTHORIZED && Boolean(request.headers.get('Authorization'))
}

/**
 * Drops the rejected token and reloads, so app start finds no token and sends the user to sign in
 * (it returns them to the page they were on). Returns false, doing nothing, when a restart already
 * happened moments ago.
 */
export function restartSignIn(now = Date.now()): boolean {
  let last = 0
  try {
    last = Number(sessionStorage.getItem(RESTART_KEY)) || 0
  } catch {
    // storage unavailable — no loop guard, still restart
  }
  if (now - last < RESTART_WINDOW_MS) return false
  try {
    sessionStorage.setItem(RESTART_KEY, String(now))
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(STORAGE_KEY__TOKEN)
  } catch {
    // ignore — the reload still sends the user back through sign-in
  }
  location.reload()
  return true
}
