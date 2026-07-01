import type { GetAccountResponse, GetVersionResponse } from '@/generated'

export type AccountDto = GetAccountResponse

export type AppVersion = {
  version: string
  commit?: string
  buildDate?: string
}

export type { GetVersionResponse }
