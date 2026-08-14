import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MessageBubble } from './MessageBubble'
import type { ChatMessage, MessagePart } from '@internal/types'

const TIP: MessagePart = {
  type: 'tip',
  tip: {
    title: 'Pick an icon for Invoices',
    body: 'The Nav Menu form previews the glyph and validates the name.',
    actionLabel: 'Open Nav Menu',
    href: '/explorer/nav-menu',
  },
}

function aiMessage(parts: MessagePart[]): ChatMessage & { parts: MessagePart[] } {
  return { id: 'm1', content: '', type: 'text', sender: 'ai', createdAt: Date.now(), parts }
}

describe('MessageBubble — tip cards', () => {
  it('renders a tip part with its heading, body, and action button', () => {
    render(<MessageBubble message={aiMessage([TIP])} onNavigate={vi.fn()} />)

    expect(screen.getByText('Pick an icon for Invoices')).toBeInTheDocument()
    expect(screen.getByText('The Nav Menu form previews the glyph and validates the name.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Open Nav Menu/ })).toBeInTheDocument()
  })

  it('routes to the tip href when the action is clicked', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    render(<MessageBubble message={aiMessage([TIP])} onNavigate={onNavigate} />)

    await user.click(screen.getByRole('button', { name: /Open Nav Menu/ }))
    expect(onNavigate).toHaveBeenCalledWith('/explorer/nav-menu')
  })

  // The card still has to explain the step when the host app cannot route.
  it('keeps the tip text but drops the button without onNavigate', () => {
    render(<MessageBubble message={aiMessage([TIP])} />)

    expect(screen.getByText('Pick an icon for Invoices')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Open Nav Menu/ })).not.toBeInTheDocument()
  })

  // suggest_ui_action renders as the card above — never also as a raw tool log line.
  it('omits suggest_ui_action from the tool-call log', () => {
    const message = {
      ...aiMessage([]),
      parts: undefined,
      toolCalls: [
        { name: 'suggest_ui_action', input: { target: 'nav-menu' } },
        { name: 'read_file', input: { path: 'src/app/nav-items.ts' } },
      ],
    }
    render(<MessageBubble message={message} />)

    expect(screen.queryByText(/suggest_ui_action/)).not.toBeInTheDocument()
    expect(screen.getByText(/src\/app\/nav-items\.ts/)).toBeInTheDocument()
  })
})
