import { StatusCodes } from 'http-status-codes'
import { errorMessage } from './error-message'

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
function classifyKind(status: number | undefined, method: string | undefined): ApiErrorKind {
  if (status === undefined || status >= StatusCodes.BAD_GATEWAY) return 'environmental'
  if (status === StatusCodes.UNAUTHORIZED) return 'call'
  return method && method !== 'GET' ? 'call' : 'page'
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
  const kind = classifyKind(status, request?.method)
  const fallback = response ? `Request failed (${status})` : "Can't reach the server"
  const message = errorMessage(error, fallback)

  return new ApiError(code, message, kind, error, status)
}
