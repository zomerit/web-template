import { useEffect, useState } from 'react'
import { withBase } from './base-url'

// `navigator.onLine` is only "has a network interface" — it reads false on VPNs, virtual
// adapters and after sleep/wake while the internet works. So the banner needs a real request.
async function reachable() {
  try {
    await fetch(`${withBase('favicon.ico')}?_=${Date.now()}`, { method: 'HEAD', cache: 'no-store' })
    return true
  } catch {
    return false
  }
}

export function useOnline() {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let cancelled = false
    const check = async () => {
      clearTimeout(timer)
      const ok = await reachable()
      if (cancelled) return
      setOnline(ok)
      if (!ok) timer = setTimeout(check, 3000)
    }
    const off = () => void check()
    const on = () => void check()
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    if (!navigator.onLine) void check()
    return () => {
      cancelled = true
      clearTimeout(timer)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}
