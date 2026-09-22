import type { AccountUpdateArgs, GetAccountResponse, GetVersionResponse } from '@/generated'

export type AccountDto = GetAccountResponse

/**
 * What the profile editor saves. `photo`: a File replaces the photo, null removes it, and
 * leaving it out keeps the current one.
 */
export type ProfileUpdate = Pick<AccountUpdateArgs, 'firstName' | 'lastName' | 'mobile'> & {
  photo?: File | null
}

export type AppVersion = {
  version: string
  commit?: string
  buildDate?: string
}

export type { GetVersionResponse }
