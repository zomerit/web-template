export const ROUTE_GENERAL_ERROR = 'error'

export const BootErrorCode = {
  ECONNREFUSED: 'ECONNREFUSED',
  AUTHORIZE_URL_FAILED: 'AUTHORIZE_URL_FAILED',
} as const

export type BootErrorCode = (typeof BootErrorCode)[keyof typeof BootErrorCode]
