import { useAccountStore } from '@/features/account'
import { useEffect } from 'react'

export function useAppInit() {
  const initAccount = useAccountStore((s) => s.init)
  useEffect(() => {
    initAccount()
  }, [initAccount])
}
