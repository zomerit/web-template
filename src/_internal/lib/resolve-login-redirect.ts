/**
 * Decide what to do with a `/auth/authorize-url` response.
 *
 * The endpoint should return `{ authorizeUrl }` as JSON; the caller then sends the
 * browser there to start Cognito login. When `authorizeUrl` is missing we must NOT
 * navigate — a bare `location.href = undefined` lands on `/undefined` and, with no
 * token, re-enters login forever. Instead we return an `error` decision so the caller
 * can show a boot error.
 *
 * A common production cause of a missing `authorizeUrl` is CloudFront serving the SPA
 * fallback (`index.html`, `Content-Type: text/html`) for `/api/*` instead of routing to
 * the API origin — typically the distribution's 403/404 `customErrorResponses` masking a
 * real API error. We detect the HTML body and surface an admin-actionable hint.
 */
export type LoginRedirectDecision = { kind: 'redirect'; authorizeUrl: string } | { kind: 'error'; message: string }

export function resolveLoginRedirect(result: {
  data?: { authorizeUrl?: string } | null
  response?: Response
}): LoginRedirectDecision {
  const authorizeUrl = result.data?.authorizeUrl
  if (authorizeUrl) return { kind: 'redirect', authorizeUrl }

  const isHtml = (result.response?.headers.get('content-type') ?? '').includes('text/html')
  const message = isHtml
    ? 'Login is unavailable: /api/auth/authorize-url returned the web app HTML instead of JSON. ' +
      'CloudFront is serving the SPA fallback for /api/* rather than routing to the API origin — ' +
      'check the /api/* cache behavior and the distribution-wide 403/404 custom error responses.'
    : 'Login is unavailable — the authorization endpoint did not return a valid URL.'
  return { kind: 'error', message }
}
