import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Panel } from '../Panel'
import { PanelSet } from '../PanelSet'
import type { PanelSetProps } from '../types'

const originalMatchMedia = window.matchMedia

function setViewport(px: number) {
  window.matchMedia = (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query)
    return {
      matches: min ? Number(min[1]) <= px : false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList
  }
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  vi.restoreAllMocks()
})

function Four(props: Partial<PanelSetProps>) {
  return (
    <PanelSet view="document" {...props}>
      <Panel id="a" title="Overview" date="2026-01-01">
        Body A
      </Panel>
      <Panel id="b" title="Details" status="warning">
        Body B
      </Panel>
      <Panel id="c" title="Pricing">
        Body C
      </Panel>
      <Panel id="d" title="FAQ">
        Body D
      </Panel>
    </PanelSet>
  )
}

describe('document', () => {
  it('stacks every panel as a labelled section in order', () => {
    render(<Four />)
    const regions = screen.getAllByRole('region')
    expect(regions.map((r) => within(r).getByRole('heading').textContent)).toEqual([
      'Overview',
      'Details',
      'Pricing',
      'FAQ',
    ])
    expect(screen.getByText('Body D')).toBeInTheDocument()
  })

  it('shows a table of contents only when regular, with ≥3 panels and toc not off', () => {
    setViewport(1280)
    const { unmount } = render(<Four />)
    expect(screen.getByRole('navigation', { name: 'On this page' })).toBeInTheDocument()
    unmount()
    render(<Four options={{ document: { toc: false } }} />)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('a TOC click scrolls to the section and marks it current', async () => {
    setViewport(1280)
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    render(<Four />)
    const toc = screen.getByRole('navigation', { name: 'On this page' })
    await userEvent.click(within(toc).getByRole('button', { name: 'Pricing' }))
    expect(scroll).toHaveBeenCalled()
    expect(scroll.mock.contexts.at(-1)).toHaveAttribute('data-panel-section', 'c')
    expect(within(toc).getByRole('button', { name: 'Pricing' })).toHaveAttribute('aria-current', 'location')
  })

  it('compact: a "Jump to" select instead of the TOC', () => {
    render(<Four />)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Jump to' })).toBeInTheDocument()
  })

  it('a deep link scrolls to its section on mount', () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    render(
      <MemoryRouter initialEntries={['/?panel=c']}>
        <Four syncUrl />
      </MemoryRouter>
    )
    expect(scroll.mock.contexts.at(-1)).toHaveAttribute('data-panel-section', 'c')
  })
})

describe('accordion-horizontal', () => {
  it('regular: exactly one open, arrows move between strips', async () => {
    setViewport(1280)
    render(<Four view="accordion-horizontal" />)
    const strips = screen.getAllByRole('button', { name: /Overview|Details|Pricing|FAQ/ })
    expect(strips.filter((b) => b.getAttribute('aria-expanded') === 'true')).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Pricing' }))
    expect(screen.getByText('Body C')).toBeInTheDocument()
    expect(screen.queryByText('Body A')).not.toBeInTheDocument()
  })

  it('compact: a vertical accordion', () => {
    render(<Four view="accordion-horizontal" />)
    expect(document.querySelector('[data-component="PanelSet"]')).toHaveAttribute('data-view', 'accordion')
    expect(screen.getByRole('button', { name: /Overview/ })).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('timeline', () => {
  it('renders an ordered list with dates in <time> and status labels', () => {
    setViewport(1280)
    render(<Four view="timeline" options={{ timeline: { marker: 'number' } }} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText('2026-01-01').tagName).toBe('TIME')
    expect(screen.getByText('Needs attention')).toBeInTheDocument()
  })

  it('names its list with the set’s aria-label', () => {
    setViewport(1280)
    render(<Four view="timeline" aria-label="Phases" />)
    expect(within(screen.getByRole('list', { name: 'Phases' })).getAllByRole('listitem')).toHaveLength(4)
  })
})

describe('columns', () => {
  it('regular: one labelled section per panel; compact adds a Jump to select', () => {
    setViewport(1280)
    const { unmount } = render(<Four view="columns" />)
    expect(screen.getAllByRole('region')).toHaveLength(4)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    unmount()
    setViewport(375)
    render(<Four view="columns" />)
    expect(screen.getByRole('combobox', { name: 'Jump to' })).toBeInTheDocument()
  })
})
