import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Panel } from './Panel'
import { PanelSet } from './PanelSet'
import type { PanelSetProps } from './types'

afterEach(() => vi.restoreAllMocks())

function Probe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output aria-label="search">{location.search}</output>
      <button type="button" onClick={() => navigate(-1)}>
        History back
      </button>
    </>
  )
}

function Tabs(props: Partial<PanelSetProps> & { prefix?: string }) {
  const { prefix = '', ...rest } = props
  return (
    <PanelSet view="tabs" syncUrl {...rest}>
      <Panel id="a" title={`${prefix}Alpha`}>
        {prefix}Body A
      </Panel>
      <Panel id="b" title={`${prefix}Beta`}>
        {prefix}Body B
      </Panel>
      <Panel id="h" title="Hidden" hidden />
      <Panel id="c" title={`${prefix}Gamma`}>
        {prefix}Body C
      </Panel>
    </PanelSet>
  )
}

function renderAt(url: string, ui: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={['/', url]} initialIndex={1}>
      {ui}
      <Probe />
    </MemoryRouter>
  )
}

const search = () => screen.getByRole('status', { name: 'search' }).textContent

describe('PanelSet — syncUrl', () => {
  it('opens the panel named in ?panel= and writes clicks back, keeping other params', async () => {
    renderAt('/page?x=1&panel=b', <Tabs />)
    expect(screen.getByText('Body B')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Gamma' }))
    expect(search()).toBe('?x=1&panel=c')
  })

  it('ignores unknown and hidden ids without rewriting the URL', () => {
    const { unmount } = renderAt('/page?panel=nope', <Tabs />)
    expect(screen.getByText('Body A')).toBeInTheDocument()
    expect(search()).toBe('?panel=nope')
    unmount()
    renderAt('/page?panel=h', <Tabs />)
    expect(screen.getByText('Body A')).toBeInTheDocument()
  })

  it('writes the param even for the first panel', async () => {
    renderAt('/page?panel=b', <Tabs />)
    await userEvent.click(screen.getByRole('tab', { name: 'Alpha' }))
    expect(search()).toBe('?panel=a')
  })

  it('uses its own param, so two sets on a page do not interfere', async () => {
    renderAt(
      '/page?tab=c',
      <>
        <Tabs />
        <Tabs syncUrl={{ param: 'tab' }} prefix="2 " />
      </>
    )
    expect(screen.getByText('2 Body C')).toBeInTheDocument()
    expect(screen.getByText('Body A')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Beta' }))
    expect(search()).toBe('?tab=c&panel=b')
  })

  it('pushes history with history: push, replaces by default', async () => {
    const { unmount } = renderAt('/page?panel=a', <Tabs syncUrl={{ history: 'push' }} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Beta' }))
    expect(search()).toBe('?panel=b')
    await userEvent.click(screen.getByRole('button', { name: 'History back' }))
    expect(search()).toBe('?panel=a')
    expect(screen.getByText('Body A')).toBeInTheDocument()
    unmount()

    renderAt('/page?panel=a', <Tabs />)
    await userEvent.click(screen.getByRole('tab', { name: 'Beta' }))
    await userEvent.click(screen.getByRole('button', { name: 'History back' }))
    // Replaced: going back leaves the page entirely (to "/").
    expect(search()).toBe('')
  })

  it('warns when value is set too, and the URL wins', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderAt('/page?panel=c', <Tabs value="b" />)
    expect(screen.getByText('Body C')).toBeInTheDocument()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('the URL wins'))
  })
})
