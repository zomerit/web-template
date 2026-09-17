import { useEffect, useRef } from 'react'
import { useConnectivityStore } from '../store/connectivity'

/**
 * Calls `onReconnect` each time the api comes back after `<ConnectivityGate>` took over. The gate
 * keeps the page mounted through an outage, so a surface whose load failed meanwhile uses this to
 * try again. `<Page error onRetry>` already does; reach for it only in a surface that doesn't.
 */
export function useReconnect(onReconnect: () => void): void {
  const retryNonce = useConnectivityStore((state) => state.retryNonce)
  const seen = useRef(retryNonce)
  const callback = useRef(onReconnect)

  useEffect(() => {
    callback.current = onReconnect
  })

  useEffect(() => {
    if (retryNonce === seen.current) return
    seen.current = retryNonce
    callback.current()
  }, [retryNonce])
}
