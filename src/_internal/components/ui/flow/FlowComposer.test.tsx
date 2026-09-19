import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FlowComposer } from './FlowComposer'

const REASON = 'Attachments aren’t available in Quick mode.'

describe('FlowComposer — attachments off for the current mode', () => {
  it('keeps the attach button on screen and explains itself when clicked', async () => {
    const onFiles = vi.fn()
    render(
      <FlowComposer onSend={vi.fn()} onFiles={onFiles} allowAttachments={false} attachmentsDisabledReason={REASON} />
    )

    const attach = screen.getByRole('button', { name: 'Attach files' })
    expect(attach).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByText(REASON)).not.toBeInTheDocument()

    await userEvent.click(attach)

    expect(screen.getByText(REASON)).toBeInTheDocument()
    expect(onFiles).not.toHaveBeenCalled()
  })

  it('withdraws the button entirely when no reason is given', () => {
    render(<FlowComposer onSend={vi.fn()} onFiles={vi.fn()} allowAttachments={false} />)

    expect(screen.queryByRole('button', { name: 'Attach files' })).not.toBeInTheDocument()
  })

  it('attaches normally when the mode allows it', async () => {
    const onFiles = vi.fn()
    render(<FlowComposer onSend={vi.fn()} onFiles={onFiles} attachmentsDisabledReason={REASON} />)

    const attach = screen.getByRole('button', { name: 'Attach files' })
    expect(attach).not.toHaveAttribute('aria-disabled')
    expect(screen.queryByText(REASON)).not.toBeInTheDocument()
  })
})

/**
 * The composer is the bottom chrome of a full-bleed surface, and in `navMode="header"` apps no
 * nav bar sits under it — so without this the send and attach controls land inside the iOS
 * home-indicator strip in an installed app, where the swipe-up gesture owns the touches.
 */
describe('FlowComposer — bottom safe area', () => {
  it('reserves the bottom inset so its controls clear the home indicator', () => {
    const { container } = render(<FlowComposer onSend={vi.fn()} />)

    const root = container.querySelector('[data-component="FlowComposer"]')
    expect(root?.className).toContain('[padding-bottom:var(--content-bottom-inset)]')
  })
})
