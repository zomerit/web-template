/**
 * Decide what to do with a `/auth/authorize-url` response.
 *
 * The endpoint should return `{ authorizeUrl }` as JSON; the caller then sends the
 * browser there to start Cognito login. When `authorizeUrl` is missing we must NOT
 * navigate — a bare `location.href = undefined` lands on `/undefined` and, with no
 * token, re-enters login forever. Instead we return an `error` decision so the caller
 * can show a boot error.
 *
 * We distinguish two failure shapes by HTTP status:
 *   - 4xx/5xx → the request *did* reach an API (or gateway) and it returned an error
 *     instead of an authorization URL — the auth endpoint threw (e.g. OIDC/Cognito not
 *     configured) or an upstream is down. Point the operator at the API logs.
 *   - 2xx with an HTML body → something served the app's own `index.html` in place of the
 *     API. Locally / in a preview sandbox this is usually just the API still starting up;
 *     in a deployment it's typically CloudFront's SPA fallback (a 403/404
 *     `customErrorResponses` rewrite) masking `/api/*` instead of routing to the API origin.
 */
export type LoginRedirectDecision = { kind: 'redirect'; authorizeUrl: string } | { kind: 'error'; message: string }

export function resolveLoginRedirect(result: {
  data?: { authorizeUrl?: string } | null
  response?: Response
}): LoginRedirectDecision {
  const authorizeUrl = result.data?.authorizeUrl
  if (authorizeUrl) return { kind: 'redirect', authorizeUrl }

  const response = result.response
  const status = response?.status ?? 0
  const isHtml = (response?.headers.get('content-type') ?? '').includes('text/html')

  let message = 'Login is unavailable — the authorization endpoint did not return a valid URL.'
  if (status >= 400) {
    message =
      `Login is unavailable: /api/auth/authorize-url failed with HTTP ${status} instead of returning an ` +
      'authorization URL. The request reached an API but it could not produce one — typically the auth service ' +
      'is misconfigured (e.g. OIDC/Cognito settings missing) or an upstream is down. Check the API logs for the ' +
      'failing request.'
  } else if (isHtml) {
    message =
      'Login is unavailable: /api/auth/authorize-url returned the web app HTML instead of JSON — the request ' +
      'never reached the API. If the API is still starting up (local dev or a preview sandbox), wait a moment ' +
      'and retry. In a deployed environment, this usually means CloudFront is serving the SPA fallback for ' +
      '/api/* instead of routing to the API origin — check the /api/* cache behavior and the distribution-wide ' +
      '403/404 custom error responses.'
  }
  return { kind: 'error', message }
}
