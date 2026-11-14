import { useEffect, useRef, useState, type ReactNode } from 'react'
import { readUpgradeNotice } from '../../lib/upgrade-notice'
import { useConnectivityStore } from '../../store/connectivity'
import { ErrorState } from '../ui/ErrorState'
import { Globe2Cancel } from '@internal/ui/icons'

const s = {
  // Covers the content column (Layout's `content` part is `relative`) — the page stays mounted
  // underneath, so a form keeps what the user typed through an outage.
  overlay: 'absolute inset-0 z-30 flex flex-col bg-surface',
}

const BACKOFF_START_MS = 1000
const BACKOFF_MAX_MS = 15000
// A failure landing this soon after a recovery means we're flapping — /api/health answers while
// the page's own call keeps failing — so each cycle doubles the backoff instead of restarting at 1s.
const FLAP_WINDOW_MS = 5000
// How long the api has to stay down before the takeover covers the page. Calls go out in
// parallel, so one can fail while its siblings are still getting answers — and any answer clears
// `down`. Showing the panel at once flashed it over a page that was loading fine.
const SHOW_AFTER_MS = 1500
// Most outages are a release restarting the server, over within a minute — and the page stays
// mounted underneath, so nothing typed is lost. Say so, rather than blame the user's network.
const RECONNECTING_MESSAGE = "This is usually a server restart and takes under a minute. Anything you've typed is kept."
// When a publish has said it is the one restarting the server (`readUpgradeNotice`), there is nothing to guess.
const UPDATING_MESSAGE = "A new version is being installed. This takes about a minute. Anything you've typed is kept."

function formatRelativeSeconds(from: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - from) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  return `${Math.round(seconds / 60)}m ago`
}

// Layer 2 (RFC 0072 §5.2) — while the connectivity store is `down`, covers the routed content
// with a takeover panel and probes /api/health with exponential backoff. The page is covered, not
// unmounted: unmounting threw away unsaved input whenever any call — a background poll — failed.
// On recovery a `<Page error>` retries its load by itself (see `useReconnect`). Mounted once in the
// shared Layout content area; Sidebar/AppBar (rendered by the caller) stay interactive.
// An upgrade notice changes the panel's title and message and nothing else. When the panel shows and
// when it clears is decided by the api's answers alone, so a notice that is wrong or left behind
// cannot hold the panel over an app whose api is answering. The page underneath is treated the same
// with or without a notice: it stays mounted, and a call sent during the gap still fails.
export function ConnectivityGate({ children }: { children: ReactNode }) {
  const down = useConnectivityStore((s) => s.down)
  const lastAttemptAt = useConnectivityStore((s) => s.lastAttemptAt)
  const apiRecovered = useConnectivityStore((s) => s.apiRecovered)
  const delayRef = useRef(BACKOFF_START_MS)
  const recoveredAtRef = useRef<number | null>(null)
  // Each recovery bumps `retryNonce`, so it names the outage in progress: the panel shows once
  // this outage has outlasted the grace period, and a later one starts its own wait.
  const retryNonce = useConnectivityStore((s) => s.retryNonce)
  const [shownFor, setShownFor] = useState<number | null>(null)
  const shown = down && shownFor === retryNonce
  // The outage a publish has claimed as its own, named the same way.
  const [updatingFor, setUpdatingFor] = useState<number | null>(null)
  const updating = updatingFor === retryNonce

  useEffect(() => {
    if (!down) return
    const timer = setTimeout(() => setShownFor(retryNonce), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [down, retryNonce])

  useEffect(() => {
    if (!down) {
      recoveredAtRef.current = Date.now()
      return
    }

    const flapping = recoveredAtRef.current !== null && Date.now() - recoveredAtRef.current < FLAP_WINDOW_MS
    delayRef.current = flapping ? Math.min(delayRef.current * 2, BACKOFF_MAX_MS) : BACKOFF_START_MS

    let cancelled = false
    let timeoutId: ReturnType<typeof setTimeout>

    // Asked at once, so the answer is in before the panel shows, and again with every failed probe:
    // an outage can start before the publish that explains it, and outlast it.
    function askWhy() {
      void readUpgradeNotice().then((upgrading) => {
        if (!cancelled) setUpdatingFor(upgrading ? retryNonce : null)
      })
    }

    async function probe() {
      try {
        const response = await fetch('/api/health')
        if (!cancelled && response.ok) {
          apiRecovered()
          return
        }
      } catch {
        // still down — fall through to reschedule
      }
      if (cancelled) return
      askWhy()
      delayRef.current = Math.min(delayRef.current * 2, BACKOFF_MAX_MS)
      timeoutId = setTimeout(probe, delayRef.current)
    }

    askWhy()
    timeoutId = setTimeout(probe, delayRef.current)

    return () => {
      cancelled = true
      clearTimeout(timeoutId)
    }
  }, [down, apiRecovered, retryNonce])

  return (
    <>
      {children}
      {shown && (
        <div className={s.overlay} data-component="ConnectivityGate" data-part="overlay">
          <ErrorState
            icon={Globe2Cancel}
            title={updating ? 'Updating…' : 'Reconnecting…'}
            message={`${updating ? UPDATING_MESSAGE : RECONNECTING_MESSAGE}${lastAttemptAt ? ` Last attempt ${formatRelativeSeconds(lastAttemptAt)}.` : ''}`}
            size="4"
            className="h-full"
          />
        </div>
      )}
    </>
  )
}
