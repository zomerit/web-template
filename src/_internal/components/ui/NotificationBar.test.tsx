import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NotificationBar } from './NotificationBar'

describe('NotificationBar', () => {
  it('announces errors and warnings as alerts', () => {
    render(
      <>
        <NotificationBar type="error">The page failed to load</NotificationBar>
        <NotificationBar type="warning">The project is read only</NotificationBar>
      </>
    )
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(2)
    expect(alerts[0]).toHaveTextContent('The page failed to load')
    expect(alerts[1]).toHaveTextContent('The project is read only')
  })

  it('announces info and success politely, as a status', () => {
    render(
      <>
        <NotificationBar type="info">An update is ready</NotificationBar>
        <NotificationBar type="success">Everything is clear</NotificationBar>
      </>
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getAllByRole('status')).toHaveLength(2)
  })

  it('renders the title, message and actions inside the bar', () => {
    render(
      <NotificationBar type="warning" title="Not applied yet" actions={<button type="button">Apply it</button>}>
        A change you made hasn’t been applied.
      </NotificationBar>
    )
    const bar = screen.getByRole('alert')
    expect(bar).toHaveTextContent('Not applied yet')
    expect(bar).toHaveTextContent('A change you made hasn’t been applied.')
    expect(screen.getByRole('button', { name: 'Apply it' })).toBeInTheDocument()
    expect(bar).toContainElement(screen.getByRole('button', { name: 'Apply it' }))
  })

  it('is dismissible only when the caller passes onClose', async () => {
    const onClose = vi.fn()
    const { rerender } = render(<NotificationBar type="success">Published</NotificationBar>)
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument()

    rerender(
      <NotificationBar type="success" onClose={onClose}>
        Published
      </NotificationBar>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('lets the caller override the role and name the bar', () => {
    render(
      <NotificationBar type="warning" role="status" aria-label="Platform update">
        An update needs your attention
      </NotificationBar>
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Platform update' })).toBeInTheDocument()
  })
})
