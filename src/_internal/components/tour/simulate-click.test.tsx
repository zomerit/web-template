import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { Panel } from '../ui/panel-set/Panel'
import { PanelSet } from '../ui/panel-set/PanelSet'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/Popover'
import { clickRefusal, simulateClick } from './simulate-click'

const originalMatchMedia = window.matchMedia

/** Regular width, so PanelSet draws tabs. */
function desktopViewport() {
  window.matchMedia = (query: string) =>
    ({
      matches: /min-width/.test(query),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

describe('simulateClick', () => {
  it('opens a kit DropdownMenu, which opens on pointer down', async () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>More</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Export</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(simulateClick(screen.getByRole('button', { name: 'More' }))).toBe('clicked')
    expect(await screen.findByRole('menuitem', { name: 'Export' })).toBeInTheDocument()
  })

  it('switches a PanelSet tab, which selects on mouse down', () => {
    desktopViewport()
    render(
      <PanelSet view="tabs">
        <Panel id="people" title="People">
          People body
        </Panel>
        <Panel id="roles" title="Roles">
          Roles body
        </Panel>
      </PanelSet>
    )
    act(() => {
      simulateClick(screen.getByRole('tab', { name: /Roles/ }))
    })
    expect(screen.getByRole('tab', { name: /Roles/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Roles body')).toBeInTheDocument()
  })

  it('opens a Popover, which opens on click', async () => {
    render(
      <Popover>
        <PopoverTrigger>Details</PopoverTrigger>
        <PopoverContent>Popover body</PopoverContent>
      </Popover>
    )
    simulateClick(screen.getByRole('button', { name: 'Details' }))
    expect(await screen.findByText('Popover body')).toBeInTheDocument()
  })

  it('fires the whole sequence in order', () => {
    const seen: string[] = []
    render(
      <button
        onPointerDown={() => seen.push('pointerdown')}
        onMouseDown={() => seen.push('mousedown')}
        onPointerUp={() => seen.push('pointerup')}
        onMouseUp={() => seen.push('mouseup')}
        onClick={() => seen.push('click')}
      >
        Go
      </button>
    )
    simulateClick(screen.getByRole('button', { name: 'Go' }))
    expect(seen).toEqual(['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
  })
})

describe('the guard (RFC 0126 §7.3)', () => {
  it('refuses a submit button and does not click it', () => {
    const onClick = vi.fn()
    render(
      <button type="submit" onClick={onClick}>
        Save
      </button>
    )
    const save = screen.getByRole('button', { name: 'Save' })
    expect(clickRefusal(save)).toBe('submit')
    expect(simulateClick(save)).toBe('refused')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('refuses any control inside a form', () => {
    render(
      <form>
        <button type="button">Add row</button>
      </form>
    )
    expect(clickRefusal(screen.getByRole('button', { name: 'Add row' }))).toBe('form')
  })

  it('refuses a descendant of data-tour-no-click', () => {
    render(
      <div data-tour-no-click="">
        <button>
          <span>Delete</span>
        </button>
      </div>
    )
    expect(clickRefusal(screen.getByText('Delete'))).toBe('no-click')
  })

  it('allows an ordinary button', () => {
    render(<button>Open</button>)
    expect(clickRefusal(screen.getByRole('button', { name: 'Open' }))).toBeNull()
  })
})
