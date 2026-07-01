import { apiGetAccount, apiGetVersion } from '@/generated'
import { create } from 'zustand'
import type { AccountDto, AppVersion } from './types'

type AccountState = {
  account: AccountDto | null
  version: AppVersion | null
  loading: boolean
  error: string | null
  init: () => Promise<void>
}

export const useAccountStore = create<AccountState>((set, get) => ({
  account: null,
  version: null,
  loading: false,
  error: null,
  init: async () => {
    if (get().loading) return
    set({ loading: true, error: null })
    try {
      const [{ data: account, error: accountErr }, { data: version, error: versionErr }] =
        await Promise.all([apiGetAccount(), apiGetVersion()])
      if (accountErr || versionErr) {
        set({ error: String(accountErr ?? versionErr) })
        return
      }
      set({ account: account ?? null, version: version ?? null })
    } catch (e) {
      set({ error: String(e) })
    } finally {
      set({ loading: false })
    }
  },
}))
