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
    waiting?.postMessage('SKIP_WAITING')
    window.location.reload()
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
