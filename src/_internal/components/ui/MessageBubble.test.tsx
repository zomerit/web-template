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

  // Tool names are the host app's vocabulary: it words each line, and can drop a call entirely.
  it('words tool-call log lines with the host describer, skipping the calls it drops', () => {
    const message = {
      ...aiMessage([]),
      parts: undefined,
      toolCalls: [
        { name: 'suggest_ui_action', input: { target: 'nav-menu' } },
        { name: 'read_file', input: { path: 'src/app/nav-items.ts' } },
      ],
    }
    const describeToolCall = (tc: { name: string; input: Record<string, unknown> }) =>
      tc.name === 'read_file' ? { verb: 'Read', target: String(tc.input.path) } : null
    render(<MessageBubble message={message} describeToolCall={describeToolCall} />)

    expect(screen.queryByText(/suggest_ui_action/)).not.toBeInTheDocument()
    expect(screen.getByText('Read src/app/nav-items.ts')).toBeInTheDocument()
  })

  it('lists a tool call by its raw name when no describer is given', () => {
    const message = { ...aiMessage([]), parts: undefined, toolCalls: [{ name: 'read_file', input: {} }] }
    render(<MessageBubble message={message} />)

    expect(screen.getByText('read_file')).toBeInTheDocument()
  })
})

describe('MessageBubble — blocked actions', () => {
  const blocked = {
    ...aiMessage([]),
    content: 'Done',
    blocked: [{ capability: 'deploy', requiredDomain: 'infra', reason: 'Needs access', taskId: 't1' }],
  }

  it('uses neutral copy by default and the host labels when given', () => {
    const { unmount } = render(<MessageBubble message={blocked} onForwardTask={vi.fn()} />)
    expect(screen.getByText('Action blocked')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Contact an expert' })).toBeInTheDocument()
    unmount()

    render(
      <MessageBubble message={blocked} onForwardTask={vi.fn()} blockedLabels={{ forwardToExpert: 'Ask our team' }} />
    )
    expect(screen.getByRole('button', { name: 'Ask our team' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Forward to colleague' })).toBeInTheDocument()
  })
})
