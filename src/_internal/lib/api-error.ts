import { StatusCodes } from 'http-status-codes'

export type ApiErrorCode = 'UNAUTHORIZED' | 'NETWORK_ERROR' | 'API_ERROR'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly data: unknown
  readonly status: number | undefined

  constructor(code: ApiErrorCode, data?: unknown, status?: number) {
    super(code)
    this.name = 'ApiError'
    this.code = code
    this.data = data
    this.status = status
  }
}

export function isUnauthorizedError(response: Response | undefined): boolean {
  return response?.status === StatusCodes.UNAUTHORIZED
}
