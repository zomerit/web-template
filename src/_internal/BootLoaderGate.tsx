import { useEffect } from 'react'
import { bootLoaderMounted } from '@internal/lib'

// Rendered by `bootstrap()` after `<App>`, so its effect runs after every effect in the app's first
// render — by then any `holdBootLoader()` the app placed on mount is counted, and the loader can
// go (or wait for it).
export function BootLoaderGate() {
  useEffect(() => bootLoaderMounted(), [])
  return null
}
