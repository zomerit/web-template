import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { ApiError } from '../../lib/api-error'
import { useConnectivityStore } from '../../store/connectivity'
import { LayoutProvider } from './LayoutContext'
import { Page } from './Page'

function renderPage(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <LayoutProvider>{ui}</LayoutProvider>
    </MemoryRouter>
  )
}

describe('Page error slot (RFC 0072 §5.3)', () => {
  it('renders children when there is no error', () => {
    renderPage(
      <Page title="Plan">
        <div>plan content</div>
      </Page>
    )
    expect(screen.getByText('plan content')).toBeInTheDocument()
  })

  it('hides children and renders ErrorState when a string error is set', () => {
    renderPage(
      <Page title="Plan" error="Request failed (500)">
        <div>plan content</div>
      </Page>
    )
    expect(screen.queryByText('plan content')).not.toBeInTheDocument()
    expect(screen.getByText('Request failed (500)')).toBeInTheDocument()
  })

  it('reads .message off an ApiError', () => {
    const err = new ApiError('API_ERROR', 'Not found', 'page', undefined, 404)
    renderPage(
      <Page title="Plan" error={err}>
        <div>plan content</div>
      </Page>
    )
    expect(screen.getByText('Not found')).toBeInTheDocument()
  })

  it('fires onRetry from the error slot', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    renderPage(
      <Page title="Plan" error="failed" onRetry={onRetry}>
        <div>plan content</div>
      </Page>
    )
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
  it('retries a failed load by itself when the api comes back', () => {
    const onRetry = vi.fn()
    const { rerender } = renderPage(
      <Page title="Plan" error="Can't reach the server" onRetry={onRetry}>
        <div>plan content</div>
      </Page>
    )

    act(() => useConnectivityStore.getState().apiFailed(new ApiError('NETWORK_ERROR', 'down', 'environmental')))
    act(() => useConnectivityStore.getState().apiRecovered())
    expect(onRetry).toHaveBeenCalledTimes(1)

    // A page that loaded fine has nothing to retry.
    rerender(
      <MemoryRouter>
        <LayoutProvider>
          <Page title="Plan" onRetry={onRetry}>
            <div>plan content</div>
          </Page>
        </LayoutProvider>
      </MemoryRouter>
    )
    act(() => useConnectivityStore.getState().apiFailed(new ApiError('NETWORK_ERROR', 'down', 'environmental')))
    act(() => useConnectivityStore.getState().apiRecovered())
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
