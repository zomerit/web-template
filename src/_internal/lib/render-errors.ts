/**
 * The error boundary's outbound channel. `RouteErrorBoundary` only announces what happened —
 * a render crash, or React clearing one — and whoever cares subscribes here, so the boundary
 * knows nothing about where a crash is reported to.
 */
export type RenderErrorListener = {
  /** A render threw and the boundary caught it. */
  crashed?: (error: unknown, componentStack?: string) => void
  /** React cleared a caught error (in practice Fast Refresh, after the fix landed). */
  recovered?: () => void
}

const listeners = new Set<RenderErrorListener>()

/** Subscribe to the boundary's crash/recovery events. Returns the unsubscribe. */
export function onRenderError(listener: RenderErrorListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// One listener failing must not stop the others; the boundary is already handling an error.
function each(call: (listener: RenderErrorListener) => void): void {
  for (const listener of listeners) {
    try {
      call(listener)
    } catch (err) {
      console.error('[render-errors] listener failed', err)
    }
  }
}

export function notifyRenderCrash(error: unknown, componentStack?: string): void {
  each((listener) => listener.crashed?.(error, componentStack))
}

export function notifyRenderRecovered(): void {
  each((listener) => listener.recovered?.())
}
