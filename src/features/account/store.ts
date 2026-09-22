import { apiGetAccount, apiGetVersion, apiUpdateAccount } from '@/generated'
import { errorMessage } from '@internal/lib'
import { create } from 'zustand'
import { uploadProfilePhoto } from './lib'
import type { AccountDto, AppVersion, ProfileUpdate } from './types'

type AccountState = {
  account: AccountDto | null
  version: AppVersion | null
  loading: boolean
  error: string | null
  saving: boolean
  init: () => Promise<void>
  /** Saves the profile and re-reads the account. Resolves to a message for the user, or null. */
  updateProfile: (update: ProfileUpdate) => Promise<string | null>
}

export const useAccountStore = create<AccountState>((set, get) => ({
  account: null,
  version: null,
  loading: false,
  error: null,
  saving: false,
  init: async () => {
    if (get().loading) return
    set({ loading: true, error: null })
    try {
      const [{ data: account, error: accountErr }, { data: version, error: versionErr }] =
        await Promise.all([apiGetAccount(), apiGetVersion()])
      if (accountErr || versionErr) {
        set({ error: errorMessage(accountErr ?? versionErr, 'Failed to load your account') })
        return
      }
      set({ account: account ?? null, version: version ?? null })
    } catch (e) {
      set({ error: errorMessage(e, 'Failed to load your account') })
    } finally {
      set({ loading: false })
    }
  },
  updateProfile: async ({ photo, ...fields }) => {
    if (get().saving) return null
    set({ saving: true })
    try {
      // Uploaded only now, on save — a photo picked and then abandoned never leaves the browser.
      const photoFileId = photo instanceof File ? await uploadProfilePhoto(photo) : photo
      const { error } = await apiUpdateAccount({ body: { ...fields, photoFileId } })
      if (error) return errorMessage(error, 'Your profile could not be saved.')

      // Re-read rather than patch locally: the photo's URL is issued by the api.
      const { data: account } = await apiGetAccount()
      if (account) set({ account })
      return null
    } catch (e) {
      return errorMessage(e, 'Your profile could not be saved.')
    } finally {
      set({ saving: false })
    }
  },
}))
