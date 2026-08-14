import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorState } from './ErrorState'

describe('ErrorState (RFC 0072 §5.3)', () => {
  it('renders title and message', () => {
    render(<ErrorState title="Couldn't load this page" message="Request failed (500)" />)
    expect(screen.getByText("Couldn't load this page")).toBeInTheDocument()
    expect(screen.getByText('Request failed (500)')).toBeInTheDocument()
  })

  it('fires onRetry when the retry button is clicked', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(<ErrorState title="Failed" onRetry={onRetry} />)

    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('omits the retry button when onRetry is not provided', () => {
    render(<ErrorState title="Failed" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('reveals details only after the disclosure is opened', async () => {
    const user = userEvent.setup()
    render(<ErrorState title="Failed" details="stack trace here" />)

    expect(screen.queryByText('stack trace here')).not.toBeInTheDocument()
    await user.click(screen.getByText('Show details'))
    expect(screen.getByText('stack trace here')).toBeInTheDocument()
  })
})
