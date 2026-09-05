import { Component, type ReactNode } from 'react'
import { reportBoundaryError, reportPreviewAlive, reportPreviewCrash } from '../../lib'
import { ErrorState } from '../ui/ErrorState'

interface RouteErrorBoundaryProps {
  children: ReactNode
}

interface RouteErrorBoundaryState {
  error: Error | null
}

// Layer 4 (RFC 0072 §5.4) — the net for a render crash, keeping Sidebar/AppBar alive instead of
// white-screening the app. The RFC describes this as a router `errorElement`, but these apps use
// <BrowserRouter>/<Routes> (not a data router), which doesn't support errorElement — a plain
// class error boundary is the equivalent for this router setup. Reset by remounting with a
// `key` (e.g. the route pathname) from the caller when navigation should clear a caught error.
export class RouteErrorBoundary extends Component<RouteErrorBoundaryProps, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('[RouteErrorBoundary]', error, info.componentStack)
    // Two audiences, two channels. In the Sapilon preview the crash becomes the studio's
    // "Fix this" offer; in a deployed app it becomes an incident on the owner's Operate
    // page. Each is a no-op in the other's context, and both in plain local dev.
    reportPreviewCrash(error, info.componentStack)
    reportBoundaryError(error, info.componentStack)
  }

  componentDidUpdate(_prevProps: RouteErrorBoundaryProps, prevState: RouteErrorBoundaryState) {
    // React cleared the caught error — in practice Fast Refresh, after the fix landed. Say so,
    // or the studio's "This page stopped working" bar outlives the crash it describes.
    if (prevState.error && !this.state.error) reportPreviewAlive()
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorState
          title="Something went wrong"
          message={this.state.error.message || 'This page hit an unexpected error.'}
          onRetry={() => window.location.reload()}
          retryLabel="Reload page"
          size="4"
          className="h-full"
        />
      )
    }
    return this.props.children
  }
}
