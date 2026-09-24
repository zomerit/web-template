import { useState } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../../Checkbox'
import { Panel } from '../Panel'
import { PanelSet } from '../PanelSet'
import type { PanelSetProps, PanelStatus } from '../types'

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

function Wizard(props: Partial<PanelSetProps> & { statuses?: Partial<Record<string, PanelStatus>>; gate?: boolean }) {
  const { statuses = {}, gate = true, ...rest } = props
  return (
    <PanelSet view="wizard" {...rest}>
      <Panel id="s1" title="Account" status={statuses.s1}>
        Step one
      </Panel>
      <Panel id="s2" title="Plan" status={statuses.s2} canAdvance={gate}>
        Step two
      </Panel>
      <Panel id="s3" title="Confirm" status={statuses.s3}>
        Step three
      </Panel>
    </PanelSet>
  )
}

const next = () => screen.getByRole('button', { name: /(Next|Finish|Create)$/ })
const step = (name: RegExp) => screen.getByRole('button', { name })

describe('wizard — regular', () => {
  it('is linear: later steps open up as Next passes each one', async () => {
    setViewport(1280)
    render(<Wizard />)
    expect(step(/Confirm/)).toBeDisabled()
    expect(step(/Plan/)).toBeDisabled()
    await userEvent.click(next())
    expect(screen.getByText('Step two')).toBeInTheDocument()
    expect(step(/Account/)).toHaveTextContent('Complete')
    expect(step(/Account/)).toBeEnabled()
    expect(step(/Confirm/)).toBeDisabled()
  })

  it('status "complete" makes later steps reachable; linear: false opens all', () => {
    setViewport(1280)
    const { unmount } = render(<Wizard statuses={{ s1: 'complete', s2: 'complete' }} />)
    expect(step(/Confirm/)).toBeEnabled()
    unmount()
    render(<Wizard options={{ wizard: { linear: false } }} />)
    expect(step(/Confirm/)).toBeEnabled()
  })

  it('disables Next while canAdvance is false', async () => {
    function Gated() {
      const [ok, setOk] = useState(false)
      return (
        <PanelSet view="wizard" defaultValue="s1">
          <Panel id="s1" title="Terms" canAdvance={ok}>
            <Checkbox label="I agree" checked={ok} onCheckedChange={(v) => setOk(v === true)} />
          </Panel>
          <Panel id="s2" title="Done" />
        </PanelSet>
      )
    }
    render(<Gated />)
    expect(next()).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: 'I agree' }))
    expect(next()).toBeEnabled()
  })

  it('onNext returning false or throwing keeps the step', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onNext = vi.fn<() => boolean>().mockReturnValueOnce(false)
    const { unmount } = render(<Wizard options={{ wizard: { onNext } }} />)
    await userEvent.click(next())
    expect(screen.getByText('Step one')).toBeInTheDocument()
    unmount()

    render(
      <Wizard
        options={{
          wizard: {
            onNext: () => {
              throw new Error('nope')
            },
          },
        }}
      />
    )
    await userEvent.click(next())
    expect(screen.getByText('Step one')).toBeInTheDocument()
    expect(error).toHaveBeenCalled()
  })

  it('shows busy while onNext is pending, then moves on', async () => {
    let resolve: () => void = () => {}
    const onNext = () => new Promise<void>((r) => (resolve = r))
    render(<Wizard options={{ wizard: { onNext } }} />)
    await userEvent.click(next())
    expect(next()).toBeDisabled()
    await act(async () => resolve())
    expect(screen.getByText('Step two')).toBeInTheDocument()
  })

  it('reads Finish (or finishLabel) on the last step and calls onComplete once', async () => {
    setViewport(1280)
    const onComplete = vi.fn()
    render(<Wizard defaultValue="s1" options={{ wizard: { onComplete, finishLabel: 'Create', linear: false } }} />)
    await userEvent.click(step(/Confirm/))
    expect(next()).toHaveTextContent('Create')
    await userEvent.click(next())
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('treats the last enabled step as the last one', () => {
    render(
      <PanelSet view="wizard" defaultValue="s1">
        <Panel id="s1" title="Only" />
        <Panel id="s2" title="Never" disabled />
      </PanelSet>
    )
    expect(next()).toHaveTextContent('Finish')
  })

  it('moves focus to the new step heading after Next, not on first render', async () => {
    render(<Wizard />)
    expect(screen.getByRole('heading', { name: 'Account' })).not.toHaveFocus()
    await userEvent.click(next())
    expect(screen.getByRole('heading', { name: 'Plan' })).toHaveFocus()
  })

  it('with syncUrl, a link past progress lands on the first unfinished step', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/?panel=s3']}>
        <Wizard syncUrl />
      </MemoryRouter>
    )
    expect(screen.getByText('Step one')).toBeInTheDocument()
    unmount()
    render(
      <MemoryRouter initialEntries={['/?panel=s3']}>
        <Wizard syncUrl statuses={{ s1: 'complete', s2: 'complete' }} />
      </MemoryRouter>
    )
    expect(screen.getByText('Step three')).toBeInTheDocument()
  })
})

describe('wizard — footer: false', () => {
  it('drops Back/Next so the steps drive a controlled wizard', async () => {
    function Controlled() {
      const [step, setStep] = useState('s1')
      return (
        <PanelSet view="wizard" value={step} options={{ wizard: { footer: false, linear: false } }}>
          <Panel id="s1" title="Pick">
            <button type="button" onClick={() => setStep('s2')}>
              Continue
            </button>
          </Panel>
          <Panel id="s2" title="Confirm">
            Confirm body
          </Panel>
        </PanelSet>
      )
    }
    render(<Controlled />)
    expect(screen.queryByRole('button', { name: /Next|Finish/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByText('Confirm body')).toBeInTheDocument()
  })
})

describe('wizard — compact', () => {
  it('shows "Step 1 of 3" and a progress bar instead of the step list', () => {
    render(<Wizard />)
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Steps' })).not.toBeInTheDocument()
  })

  it('opens the step list from the "Step 1 of 3" toggle and closes it on a pick', async () => {
    render(<Wizard />)
    const toggle = screen.getByRole('button', { name: /Step 1 of 3/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('list', { name: 'Steps' })).toBeInTheDocument()
    expect(step(/Plan/)).toBeDisabled()
    await userEvent.click(step(/Account/))
    expect(screen.queryByRole('list', { name: 'Steps' })).not.toBeInTheDocument()
  })
})
