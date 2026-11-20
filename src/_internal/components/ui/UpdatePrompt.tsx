import { kitMessages } from '@internal/lib'
import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppVersionStore } from '../../store/app-version'
import { NotificationBarView } from './NotificationBar'
import { Toast } from './Toast'

/**
 * Tells the user a newer version of the app was published (see `installVersionCheck`). It never
 * reloads on its own while the user stays on a page, so nothing typed is lost; the next move to
 * another page loads the new version instead.
 */
export function UpdatePrompt() {
  const latest = useAppVersionStore((s) => s.latest)
  const dismissed = useAppVersionStore((s) => s.dismissed)
  const dismiss = useAppVersionStore((s) => s.dismiss)
  const { pathname } = useLocation()
  // The page the user was on when the update was found. Only the path counts: query-string
  // updates (filters, search boxes) are not a page change.
  const foundOn = useRef<string | null>(null)

  useEffect(() => {
    if (!latest) return
    if (foundOn.current === null) foundOn.current = pathname
    else if (pathname !== foundOn.current) window.location.reload()
  }, [latest, pathname])

  return (
    <Toast
      open={!!latest && !dismissed}
      duration={Infinity}
      onOpenChange={(open) => {
        if (!open) dismiss()
      }}
    >
      {/* The toast is only a frame; the bar draws the fill (RFC 0125), as in <Toaster>. */}
      <NotificationBarView
        item={{
          type: 'info',
          title: kitMessages().feedback.newVersionTitle,
          message: kitMessages().feedback.newVersionMessage,
          actions: [{ label: kitMessages().feedback.reload, handler: () => window.location.reload() }],
        }}
        onClose={dismiss}
      />
    </Toast>
  )
}
