import { memo } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Panel } from './Panel'
import { PanelSet } from './PanelSet'
import { usePanelSet } from './PanelSetContext'
import type { PanelViewProps } from './types'

const originalMatchMedia = window.matchMedia

/** jsdom measures 0 wide, so presentation follows the viewport: make `(min-width: Npx)` match up to `px`. */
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

function Three(props: Partial<Parameters<typeof PanelSet>[0]>) {
  return (
    <PanelSet view="tabs" {...props}>
      <Panel id="a" title="Alpha">
        Body A
      </Panel>
      <Panel id="b" title="Beta" badge={3}>
        Body B
      </Panel>
      <Panel id="c" title="Gamma" status="error" disabled>
        Body C
      </Panel>
    </PanelSet>
  )
}

describe('PanelSet — tabs', () => {
  it('names triggers by title and selects by click and arrow key', async () => {
    setViewport(1024)
    const onValueChange = vi.fn()
    render(<Three onValueChange={onValueChange} />)
    expect(screen.getByRole('tab', { name: /Alpha/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Body A')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: /Beta/ }))
    expect(screen.getByText('Body B')).toBeInTheDocument()
    expect(onValueChange).toHaveBeenLastCalledWith('b')

    await userEvent.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: /Alpha/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('does not select a disabled tab', async () => {
    render(<Three />)
    const gamma = screen.getByRole('tab', { name: /Gamma/ })
    expect(gamma).toBeDisabled()
    await userEvent.click(gamma)
    expect(screen.queryByText('Body C')).not.toBeInTheDocument()
  })

  it('draws a badge and a status label', () => {
    render(<Three />)
    expect(within(screen.getByRole('tab', { name: /Beta/ })).getByText('3')).toBeInTheDocument()
    expect(within(screen.getByRole('tab', { name: /Gamma/ })).getByText('Has errors')).toBeInTheDocument()
  })

  it('respects a controlled value', async () => {
    const onValueChange = vi.fn()
    render(<Three value="b" onValueChange={onValueChange} />)
    expect(screen.getByText('Body B')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: /Alpha/ }))
    expect(onValueChange).toHaveBeenCalledWith('a')
    expect(screen.getByText('Body B')).toBeInTheDocument()
  })

  it('unmounts inactive bodies unless keepMounted, which hides them instead', () => {
    const { unmount } = render(<Three />)
    expect(screen.queryByText('Body B')).not.toBeInTheDocument()
    unmount()
    render(<Three keepMounted />)
    const body = screen.getByText('Body B')
    expect(body.closest('[role="tabpanel"]')).toHaveAttribute('hidden')
    expect(screen.getByText('Body A').closest('[role="tabpanel"]')).not.toHaveAttribute('hidden')
  })

  it('skips hidden panels, false children and flattens fragments', () => {
    const off = [false][0]
    render(
      <PanelSet view="tabs">
        <>
          <Panel id="a" title="Alpha" />
          <Panel id="h" title="Hidden" hidden />
        </>
        {off && <Panel id="x" title="Never" />}
        <Panel id="b" title="Beta" />
      </PanelSet>
    )
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Alpha', 'Beta'])
  })
})

describe('PanelSet — tabs options', () => {
  it('names the tab list, renders actions in the strip and merges classNames', () => {
    render(
      <PanelSet
        view="tabs"
        aria-label="Failure details"
        options={{
          tabs: {
            fill: true,
            actions: <button type="button">Refresh</button>,
            classNames: { trigger: 'custom-trigger' },
          },
        }}
      >
        <Panel id="a" title="Alpha">
          Body A
        </Panel>
        <Panel id="b" title="Beta" />
      </PanelSet>
    )
    const list = screen.getByRole('tablist', { name: 'Failure details' })
    expect(list.closest('[data-part="tab-bar"]')).toContainElement(screen.getByRole('button', { name: 'Refresh' }))
    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveClass('custom-trigger')
    const panel = screen.getByText('Body A').closest('[role="tabpanel"]')
    expect(panel).toHaveClass('flex-1', 'min-h-0')
    // `fill` keeps the gap between the strip and the body.
    expect(panel).toHaveClass('mt-4')
  })
})

describe('PanelSet — accordion', () => {
  function Accordion(props: Partial<Parameters<typeof PanelSet>[0]>) {
    return (
      <PanelSet view="accordion" {...props}>
        <Panel id="a" title="Alpha" description="First">
          Body A
        </Panel>
        <Panel id="b" title="Beta">
          Body B
        </Panel>
      </PanelSet>
    )
  }

  it('starts with everything closed, even with a defaultValue', () => {
    render(<Accordion defaultValue="b" />)
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: /Beta/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens a requested panel', () => {
    render(<Accordion value="b" />)
    expect(screen.getByRole('button', { name: /Beta/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('opening makes a panel active; collapsing it leaves onValueChange quiet', async () => {
    const onValueChange = vi.fn()
    render(<Accordion onValueChange={onValueChange} />)
    await userEvent.click(screen.getByRole('button', { name: /Alpha/ }))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenLastCalledWith('a')
    expect(screen.getByText('Body A')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /Alpha/ }))
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-expanded', 'false')
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('keeps one open unless multiple', async () => {
    const { unmount } = render(<Accordion />)
    await userEvent.click(screen.getByRole('button', { name: /Alpha/ }))
    await userEvent.click(screen.getByRole('button', { name: /Beta/ }))
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-expanded', 'false')
    unmount()

    render(<Accordion options={{ accordion: { multiple: true } }} />)
    await userEvent.click(screen.getByRole('button', { name: /Alpha/ }))
    await userEvent.click(screen.getByRole('button', { name: /Beta/ }))
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /Beta/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('takes the open panels from the page when controlled', async () => {
    const onOpenChange = vi.fn()
    render(<Accordion options={{ accordion: { multiple: true, open: ['a', 'b'], onOpenChange } }} />)
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /Beta/ })).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('button', { name: /Alpha/ }))
    expect(onOpenChange).toHaveBeenLastCalledWith(['b'])
    // The page did not follow, so Alpha stays open.
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-expanded', 'true')
  })
})

describe('PanelSet — responsive view', () => {
  function Responsive() {
    return (
      <PanelSet view={{ initial: 'accordion', md: 'tabs' }}>
        <Panel id="a" title="Alpha">
          Body A
        </Panel>
        <Panel id="b" title="Beta">
          Body B
        </Panel>
      </PanelSet>
    )
  }

  it('draws tabs on a wide viewport and an accordion on a phone', () => {
    setViewport(1024)
    const { unmount } = render(<Responsive />)
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    unmount()
    setViewport(375)
    render(<Responsive />)
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps the active panel across a view switch', async () => {
    setViewport(1024)
    const { rerender } = render(<Responsive />)
    await userEvent.click(screen.getByRole('tab', { name: 'Beta' }))
    setViewport(375)
    // A new breakpoint snapshot is read on the next render.
    rerender(<Responsive />)
    rerender(<Responsive />)
    expect(await screen.findByRole('button', { name: /Beta/ })).toHaveAttribute('aria-expanded', 'true')
  })
})

describe('PanelSet — custom views and usePanelSet', () => {
  it('gives a custom view the model', async () => {
    function Chips({ model, compact }: PanelViewProps) {
      return (
        <div>
          <span>compact:{String(compact)}</span>
          {model.panels.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === model.active} onClick={() => model.setActive(p.id)}>
              {p.title}
            </button>
          ))}
        </div>
      )
    }
    const Memo = memo(Chips)
    render(
      <PanelSet view={{ initial: Memo }}>
        <Panel id="a" title="Alpha" />
        <Panel id="b" title="Beta" />
      </PanelSet>
    )
    expect(screen.getByText('compact:true')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Beta' }))
    expect(screen.getByRole('button', { name: 'Beta' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('usePanelSet() reads the model inside a body and throws outside one', async () => {
    function Next() {
      const model = usePanelSet()
      return (
        <button type="button" onClick={() => model.setActive('b')}>
          Go to Beta
        </button>
      )
    }
    render(
      <PanelSet view="tabs">
        <Panel id="a" title="Alpha">
          <Next />
        </Panel>
        <Panel id="b" title="Beta">
          Body B
        </Panel>
      </PanelSet>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Go to Beta' }))
    expect(screen.getByText('Body B')).toBeInTheDocument()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Next />)).toThrow('usePanelSet() must be called inside a <PanelSet>')
  })

  it('renders without a router when syncUrl is off', () => {
    render(<Three />)
    expect(screen.getAllByRole('tab')).toHaveLength(3)
  })
})

describe('PanelSet — Quick help anchors (RFC 0126 §8.2)', () => {
  it('names each tab by its panel id', () => {
    setViewport(1024)
    render(<Three />)
    expect(screen.getByRole('tab', { name: /Beta/ })).toHaveAttribute('data-tour', 'panel:b')
  })

  it('names each accordion header too', () => {
    setViewport(1024)
    render(<Three view="accordion" />)
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('data-tour', 'panel:a')
  })
})
