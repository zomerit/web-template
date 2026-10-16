import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PublicPage } from './PublicPage'

describe('PublicPage', () => {
  it('shows the business, one heading and the content, with no navigation', () => {
    render(
      <PublicPage title="Your quote" brand="Juniper & Co." footer="Questions? hello@juniper.test">
        <p>Quote Q-0042</p>
      </PublicPage>
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Your quote' })).toBeTruthy()
    expect(screen.getByText('Juniper & Co.')).toBeTruthy()
    expect(screen.getByText('Quote Q-0042')).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('renders a failure instead of the content, with a retry', async () => {
    const onRetry = vi.fn()
    render(
      <PublicPage title="Your quote" error="This link has expired." onRetry={onRetry}>
        <p>secret</p>
      </PublicPage>
    )
    expect(screen.queryByText('secret')).toBeNull()
    expect(screen.getByText('This link has expired.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
  })
})
