import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Add, Delete, Edit } from '../ui/icons'
import { TooltipProvider } from '../ui/Tooltip'
import { LayoutProvider } from './LayoutContext'
import { SidebarHeader } from './SidebarHeader'

function renderHeader(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <LayoutProvider>
        <TooltipProvider>{ui}</TooltipProvider>
      </LayoutProvider>
    </MemoryRouter>
  )
}

/**
 * `placement` is the only axis that moves an action, and both headers read it the same way.
 * Before this, `SidebarHeader` read `modifiers: ['overflow']` while `PageHeader` read
 * `placement` — so `placement: 'overflow'` on a sidebar action was silently ignored and
 * rendered a second visible button next to the one it was meant to replace.
 */
describe('SidebarHeader action placement', () => {
  it('puts an overflow action in the ⋯ menu, not the header row', async () => {
    renderHeader(
      <SidebarHeader
        title="Topics"
        actions={[
          { name: 'add', label: 'Add topic', icon: Add, handler: vi.fn() },
          { name: 'rename', label: 'Rename', icon: Edit, placement: 'overflow', handler: vi.fn() },
        ]}
      />
    )

    expect(screen.getByRole('button', { name: 'Add topic' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
    expect(await screen.findByRole('menuitem', { name: 'Rename' })).toBeInTheDocument()
  })

  it('renders no ⋯ trigger when nothing is placed in overflow', () => {
    renderHeader(
      <SidebarHeader title="Topics" actions={[{ name: 'add', label: 'Add topic', icon: Add, handler: vi.fn() }]} />
    )
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument()
  })

  it('treats an action with no placement as a header button', () => {
    renderHeader(
      <SidebarHeader title="Topics" actions={[{ name: 'add', label: 'Add topic', icon: Add, handler: vi.fn() }]} />
    )
    expect(screen.getByRole('button', { name: 'Add topic' })).toBeInTheDocument()
  })

  it('orders secondary actions before the primary one', () => {
    renderHeader(
      <SidebarHeader
        title="Topics"
        actions={[
          { name: 'add', label: 'Add topic', icon: Add, placement: 'primary', handler: vi.fn() },
          { name: 'clear', label: 'Clear', icon: Delete, placement: 'secondary', handler: vi.fn() },
        ]}
      />
    )
    const buttons = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(buttons.indexOf('Clear')).toBeLessThan(buttons.indexOf('Add topic'))
  })

  it('fires the handler of a header action', async () => {
    const handler = vi.fn()
    renderHeader(<SidebarHeader title="Topics" actions={[{ name: 'add', label: 'Add topic', icon: Add, handler }]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Add topic' }))
    expect(handler).toHaveBeenCalledOnce()
  })
})

/**
 * `accent` is what a "round green + button" is supposed to be — a modifier, not 60 characters
 * of hand-rolled Tailwind on a raw `<button>`. Its ink is `primary-foreground`, never
 * `text-primary`, which would be the accent on top of itself.
 */
describe('SidebarHeader accent action', () => {
  it('fills the action with the theme accent and implies the disc shape', () => {
    renderHeader(
      <SidebarHeader
        title="Topics"
        actions={[{ name: 'add', label: 'Add topic', icon: Add, modifiers: ['accent'], handler: vi.fn() }]}
      />
    )
    const button = screen.getByRole('button', { name: 'Add topic' })
    expect(button.className).toContain('bg-primary')
    expect(button.className).toContain('text-primary-foreground')
    expect(button.className).toContain('rounded-full')
    expect(button.className).not.toContain('bg-muted')
  })

  it('leaves an ordinary action unfilled', () => {
    renderHeader(
      <SidebarHeader title="Topics" actions={[{ name: 'add', label: 'Add topic', icon: Add, handler: vi.fn() }]} />
    )
    expect(screen.getByRole('button', { name: 'Add topic' }).className).not.toContain('bg-primary')
  })
})
