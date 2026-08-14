import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/api-error'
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
})
