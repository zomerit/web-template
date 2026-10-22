import { StatusCodes } from 'http-status-codes'
import { errorMessage } from './error-message'

export const UNREACHABLE_MESSAGE = "Can't reach the server. Try again in a moment."

export type ApiErrorCode = 'UNAUTHORIZED' | 'NETWORK_ERROR' | 'API_ERROR'

// Decides which failure layer renders the error — see RFC 0072 §4.
// - environmental: fetch failure / timeout / 502-504 (no answer, or a gateway answering for a
//   dead api) — app-shell connectivity takeover
// - page: 404/403/409 and other 4xx on a GET (initial load), plus a 500 on a GET — <Page error> slot
// - call: 4xx/500 on a mutation the user triggered — existing toast/inline handling
export type ApiErrorKind = 'environmental' | 'page' | 'call'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly kind: ApiErrorKind
  readonly data: unknown
  readonly status: number | undefined

  constructor(code: ApiErrorCode, message: string, kind: ApiErrorKind, data?: unknown, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.kind = kind
    this.data = data
    this.status = status
  }
}

export function isUnauthorizedError(response: Response | undefined): boolean {
  return response?.status === StatusCodes.UNAUTHORIZED
}

// A 500 is NOT environmental: the api answered, so the server is reachable — one handler threw.
// Routing it to the takeover would flap forever (the gate's /api/health probe succeeds, the gate
// clears, the page refetches, the same handler 500s again — a retry loop every second). Only a
// missing answer or a gateway-level 502/503/504 (vite's dev proxy, ALB, CloudFront in front of a
// dead api) means "can't reach the server".
// A 503 the api chose to send carries its own `{ code }` (like "secrets_unavailable" — the same
// line `isGatewayFailure` draws): the server answered, so it is the call that failed, not the
// connection. Taking it for an outage covered the page with "Reconnecting…" while the api was fine.
function classifyKind(status: number | undefined, method: string | undefined, error: unknown): ApiErrorKind {
  const answered = status === StatusCodes.SERVICE_UNAVAILABLE && hasErrorCode(error)
  if (status === undefined || (status >= StatusCodes.BAD_GATEWAY && !answered)) return 'environmental'
  if (status === StatusCodes.UNAUTHORIZED) return 'call'
  return method && method !== 'GET' ? 'call' : 'page'
}

function hasErrorCode(error: unknown): boolean {
  return !!error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
}

// Normalizes any failure the generated client can produce — a parsed JSON error body, a thrown
// network error, or a plain string — into the single ApiError shape every store/page can rely on.
export function toApiError(error: unknown, response: Response | undefined, request: Request | undefined): ApiError {
  if (error instanceof ApiError) return error

  const status = response?.status
  const code: ApiErrorCode =
    status === StatusCodes.UNAUTHORIZED
      ? 'UNAUTHORIZED'
      : !response || status! >= StatusCodes.BAD_GATEWAY
        ? 'NETWORK_ERROR'
        : 'API_ERROR'
  const kind = classifyKind(status, request?.method, error)
  // No answer from the api — a thrown "Failed to fetch", or a gateway's HTML page — says nothing
  // the user can act on, and is usually a restart (a release) that is over within a minute. A
  // JSON `{ message }` the api itself sent (a 503 like "secrets_unavailable") is kept.
  const environmental = kind === 'environmental'
  const unanswered = environmental && (typeof error === 'string' || error instanceof Error)
  const fallback = environmental ? UNREACHABLE_MESSAGE : `Request failed (${status})`
  const message = unanswered ? UNREACHABLE_MESSAGE : errorMessage(error, fallback)

  return new ApiError(code, message, kind, error, status)
}

/**
 * Describes a failed api call for a message a human has to act on.
 *
 * An `error` handed back by the generated client means the api ANSWERED with a non-2xx — a
 * genuine network failure throws out of the call instead (see `fetchWithApiError`). So a caller
 * that reports "could not reach the API" for every `error` sends the reader off to restart a
 * server that was never down. Keep the status: it is what separates a rejected request (401)
 * from a handler that threw (500).
 */
export function apiFailureDetail(error: unknown): string {
  const status = failureStatus(error)
  const message = errorMessage(error, status ? 'the request was rejected' : "couldn't reach the API")
  return status ? `${message} (HTTP ${status})` : message
}

// An app that wires `registerErrorInterceptors` gets an ApiError; one that does not gets the
// parsed error body straight from the generated client, which carries the status the api put
// in it. Read both, so the status survives either wiring.
function failureStatus(error: unknown): number | undefined {
  if (error instanceof ApiError) return error.status
  if (error && typeof error === 'object') {
    const status = (error as { status?: unknown }).status
    if (typeof status === 'number') return status
  }
  return undefined
}
