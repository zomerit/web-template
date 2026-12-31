import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Storage } from '../ui/icons'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LayoutProvider } from './LayoutContext'
import { NavPanel } from './NavPanel'
import type { NavItem } from './types'

const NAV_ITEMS: NavItem[] = [
  { icon: Storage, label: 'Projects', href: '/projects' },
  { icon: Storage, label: 'Billing', href: '/billing', group: 'Financial' },
]

function renderPanel() {
  return render(
    <MemoryRouter>
      <LayoutProvider>
        <NavPanel
          navItems={NAV_ITEMS}
          brandSlot={<div>Brand</div>}
          bottomSlot={<div>Custom item</div>}
          userSlot={<div>Account</div>}
        />
      </LayoutProvider>
    </MemoryRouter>
  )
}

// The panel is a regular-width surface: test-setup's matchMedia matches nothing, which is a phone.
const realMatchMedia = window.matchMedia
beforeEach(() => {
  window.matchMedia = ((query: string) => ({
    ...realMatchMedia(query),
    matches: query.includes('min-width: 768px'),
  })) as typeof window.matchMedia
})
afterEach(() => {
  window.matchMedia = realMatchMedia
})

describe('NavPanel', () => {
  beforeEach(() => localStorage.clear())

  it('collapses from the brand row and hides the brand and the custom slot', async () => {
    const user = userEvent.setup()
    renderPanel()

    expect(screen.getByText('Brand')).toBeInTheDocument()
    expect(screen.getByText('Custom item')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Collapse navigation' }))

    expect(screen.queryByText('Brand')).not.toBeInTheDocument()
    expect(screen.queryByText('Custom item')).not.toBeInTheDocument()
    // The account row survives — collapsed still needs a way into the account menu.
    expect(screen.getByText('Account')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Expand navigation' })).toBeInTheDocument()
  })

  it('keeps nav links named and styled while collapsed', async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.click(screen.getByRole('button', { name: 'Collapse navigation' }))

    // Radix's `asChild` slot merges className by string concatenation, so wrapping a NavLink
    // directly in the collapsed Tooltip used to stringify its className *function* into the
    // class attribute — leaving every collapsed item unstyled.
    const link = screen.getByRole('link', { name: 'Projects' })
    expect(link.className).not.toContain('=>')
    expect(link.className).toContain('justify-center')
  })

  it('remembers the collapsed state across mounts', async () => {
    const user = userEvent.setup()
    const { unmount } = renderPanel()

    await user.click(screen.getByRole('button', { name: 'Collapse navigation' }))
    unmount()
    renderPanel()

    expect(screen.getByRole('button', { name: 'Expand navigation' })).toBeInTheDocument()
  })
})

describe('NavPanel — Quick help anchors (RFC 0126 §8.2)', () => {
  it('names each nav item by its href', () => {
    renderPanel()
    expect(screen.getByRole('link', { name: /Projects/ })).toHaveAttribute('data-tour', 'nav:/projects')
  })
})
