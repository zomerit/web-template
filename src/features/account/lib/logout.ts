import { STORAGE_KEY__TOKEN } from '@internal/constants'

/**
 * Logs the current user off: clears the auth token and forces a full reload.
 * The reload re-runs `app-init`, which finds no token and redirects to login.
 */
export function logout() {
  localStorage.removeItem(STORAGE_KEY__TOKEN)
  window.location.href = '/'
}
