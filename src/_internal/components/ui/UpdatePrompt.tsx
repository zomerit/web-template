import { useState, useEffect } from 'react'
import { Toast, ToastTitle, ToastDescription, ToastAction, ToastClose } from './Toast'

export function UpdatePrompt() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    const handler = (e: Event) => setWaiting((e as CustomEvent).detail.sw)
    window.addEventListener('sw:update', handler)
    return () => window.removeEventListener('sw:update', handler)
  }, [])

  const apply = () => {
    if (!waiting) return
    // Reload once the new worker has taken over — reloading straight away lands back on the old
    // one, and the update only shows after a second reload. The timer covers a worker that never
    // answers SKIP_WAITING.
    let reloaded = false
    const reload = () => {
      if (reloaded) return
      reloaded = true
      window.location.reload()
    }
    navigator.serviceWorker?.addEventListener('controllerchange', reload, { once: true })
    setTimeout(reload, 3000)
    waiting.postMessage('SKIP_WAITING')
  }

  return (
    <Toast
      open={!!waiting}
      onOpenChange={(open) => {
        if (!open) setWaiting(null)
      }}
    >
      <div className="flex-1">
        <ToastTitle>Update available</ToastTitle>
        <ToastDescription>A new version is ready.</ToastDescription>
      </div>
      <ToastAction altText="Reload to update" onClick={apply}>
        Update
      </ToastAction>
      <ToastClose />
    </Toast>
  )
}
