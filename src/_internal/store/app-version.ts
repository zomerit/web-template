import { create } from 'zustand'

type AppVersionState = {
  /** A build newer than the one running, once `installVersionCheck` has seen it. */
  latest: string | null
  /** The user closed the prompt for `latest`; the next page change still reloads. */
  dismissed: boolean
  updateFound: (latest: string) => void
  dismiss: () => void
}

// Fed by installVersionCheck, read by <UpdatePrompt>.
export const useAppVersionStore = create<AppVersionState>((set, get) => ({
  latest: null,
  dismissed: false,
  updateFound: (latest) => {
    if (get().latest === latest) return
    // A publish after the one already announced asks again.
    set({ latest, dismissed: false })
  },
  dismiss: () => set({ dismissed: true }),
}))
