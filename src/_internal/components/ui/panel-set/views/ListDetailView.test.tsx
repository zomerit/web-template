import { render, screen } from '@testing-library/react'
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
})

function Sections(props: Partial<PanelSetProps>) {
  return (
    <PanelSet view="list-detail" {...props}>
      <Panel id="a" title="Profile" description="Name and photo">
        Profile body
      </Panel>
      <Panel id="b" title="Billing">
        Billing body
      </Panel>
      <Panel id="c" title="Team">
        Team body
      </Panel>
    </PanelSet>
  )
}

describe('list-detail', () => {
  it('regular: a vertical tablist beside the detail', async () => {
    setViewport(1024)
    render(<Sections />)
    const list = screen.getByRole('tablist')
    expect(list).toHaveAttribute('aria-orientation', 'vertical')
    expect(screen.getByText('Profile body')).toBeInTheDocument()
    // Inactive panels stay hidden, so they take no room beside the list.
    expect(screen.getAllByRole('tabpanel', { hidden: true }).filter((p) => !p.hidden)).toHaveLength(1)
    screen.getByRole('tab', { name: /Profile/ }).focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByText('Billing body')).toBeInTheDocument()
  })

  it('compact: list → detail with focus on the heading → Back to the list with focus on the row', async () => {
    const onValueChange = vi.fn()
    render(<Sections onValueChange={onValueChange} />)
    expect(screen.queryByText('Profile body')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Billing/ }))
    expect(screen.getByText('Billing body')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Billing' })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onValueChange).toHaveBeenLastCalledWith(null)
    expect(screen.queryByText('Billing body')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Billing/ })).toHaveFocus()
  })

  it('compact: a linked panel opens its detail directly', () => {
    render(
      <MemoryRouter initialEntries={['/?panel=c']}>
        <Sections syncUrl />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { name: 'Team' })).toBeInTheDocument()
    expect(screen.getByText('Team body')).toBeInTheDocument()
  })
})
