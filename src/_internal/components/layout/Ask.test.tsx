import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { Storage } from '../ui/icons'
import { Layout } from './Layout'
import { useAsideContent } from './LayoutContext'
import type { NavItem, NavMode } from './types'

// Otopic EDD 0002 Tasks A4–A5 — the Ask entry and the Ask layer. test-setup's matchMedia matches
// nothing, so the shell renders at compact (phone) width unless a test widens it.

const NAV_ITEMS: NavItem[] = [
  { icon: Storage, label: 'Topics', href: '/' },
  { icon: Storage, label: 'Todo', href: '/todo' },
]

const realMatchMedia = window.matchMedia
function setDesktop() {
  window.matchMedia = ((query: string) => ({
    ...realMatchMedia(query),
    matches: query.includes('min-width: 768px') || query.includes('min-height') || query.includes('fine'),
    media: query,
  })) as typeof window.matchMedia
}
afterEach(() => {
  window.matchMedia = realMatchMedia
})

function OpenAside() {
  const [shown, setShown] = useState(false)
  useAsideContent(shown ? <p>detail</p> : null, () => setShown(false))
  return (
    <button type="button" onClick={() => setShown(true)}>
      open detail
    </button>
  )
}

function Shell({ navMode = 'ribbon' as NavMode, initiallyOpen = false }) {
  const [open, setOpen] = useState(initiallyOpen)
  return (
    <MemoryRouter>
      <Layout
        navItems={NAV_ITEMS}
        navMode={navMode}
        ask={{ label: 'Ask', icon: Storage, open, onOpenChange: setOpen }}
        askPanel={<input aria-label="Ask or search" />}
      >
        <OpenAside />
      </Layout>
    </MemoryRouter>
  )
}

describe('Ask entry', () => {
  it('is the first item in the desktop rail, before the first nav link', () => {
    setDesktop()
    render(<Shell />)
    const rail = screen.getByRole('navigation', { name: 'Primary', hidden: true })
    const first = rail.firstElementChild!
    expect(first).toHaveAttribute('data-part', 'ask')
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(within(rail).getAllByRole('link', { hidden: true })[0].compareDocumentPosition(first)).toBe(
      Node.DOCUMENT_POSITION_PRECEDING
    )
  })

  it('is the first row of the NavPanel in sidebar mode', () => {
    setDesktop()
    const { container } = render(<Shell navMode="sidebar" />)
    const panel = container.querySelector('[data-component="NavPanel"]')!
    const ask = panel.querySelector('[data-part="ask"] button')!
    const firstLink = panel.querySelector('a')!
    expect(ask.compareDocumentPosition(firstLink)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('floats at the bottom right on a phone, clear of the nav and action bars', () => {
    const { container } = render(<Shell />)
    const button = container.querySelector('[data-component="AskButton"]')!
    expect(button).toHaveAccessibleName('Ask')
    expect(button.className).toContain('--bottom-nav-height')
    expect(button.className).toContain('--bottom-action-bar-height')
  })

  it('hides the floating button while open', () => {
    const { container } = render(<Shell />)
    fireEvent.click(container.querySelector('[data-component="AskButton"]')!)
    expect(container.querySelector('[data-component="AskButton"]')).toBeNull()
  })

  it('hides the floating button while the Aside is a full-screen page', () => {
    const { container } = render(<Shell />)
    fireEvent.click(screen.getByText('open detail'))
    expect(container.querySelector('[data-component="AskButton"]')).toBeNull()
  })
})

describe('Ask layer', () => {
  it('opens a non-modal desktop panel, focuses into it, and returns focus on Escape', () => {
    setDesktop()
    render(<Shell />)
    const rail = screen.getByRole('navigation', { name: 'Primary', hidden: true })
    const button = rail.querySelector<HTMLButtonElement>('[data-part="ask"]')!
    button.focus()
    fireEvent.click(button)

    const layer = document.querySelector('[data-component="AskLayer"]')!
    expect(layer.tagName).toBe('SECTION')
    expect(layer).not.toHaveAttribute('aria-modal')
    expect(document.activeElement).toBe(screen.getByLabelText('Ask or search'))
    expect(button).toHaveAttribute('aria-expanded', 'true')

    fireEvent.keyDown(screen.getByLabelText('Ask or search'), { key: 'Escape' })
    expect(document.querySelector('[data-component="AskLayer"]')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('opens a full-screen sheet on a phone whose back button closes it', () => {
    const { container } = render(<Shell />)
    fireEvent.click(container.querySelector('[data-component="AskButton"]')!)
    const sheet = screen.getByRole('dialog', { name: 'Ask' })
    expect(sheet).toHaveAttribute('data-part', 'sheet')
    fireEvent.click(within(sheet).getByRole('button', { name: 'Back' }))
    expect(screen.queryByRole('dialog', { name: 'Ask' })).toBeNull()
  })

  it("pushes a history entry on a phone, so the browser's Back closes the sheet", () => {
    const { container } = render(<Shell />)
    const before = window.history.length
    fireEvent.click(container.querySelector('[data-component="AskButton"]')!)
    expect(window.history.length).toBe(before + 1)
    expect(window.history.state?.__askLayer).toBe(true)

    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(screen.queryByRole('dialog', { name: 'Ask' })).toBeNull()
  })
})

describe('Ask entry: false', () => {
  function LayerOnly({ open }: { open: boolean }) {
    return (
      <MemoryRouter>
        <Layout
          navItems={NAV_ITEMS}
          ask={{ label: 'Agent', icon: Storage, open, onOpenChange: () => {}, entry: false }}
          askPanel={<p>panel body</p>}
        >
          <p>page</p>
        </Layout>
      </MemoryRouter>
    )
  }

  it('draws no entry, on a computer or a phone', () => {
    const { container } = render(<LayerOnly open={false} />)
    expect(container.querySelector('[data-component="AskButton"]')).toBeNull()
    expect(container.querySelector('[data-part="ask"]')).toBeNull()
  })

  it('still draws the layer while open', () => {
    render(<LayerOnly open />)
    expect(screen.getByText('panel body')).toBeInTheDocument()
  })
})
