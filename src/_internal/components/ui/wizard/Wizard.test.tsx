import { Wizard } from './Wizard'
import type { WizardStep } from '@internal/lib'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const fieldStep = (id: string, label: string): WizardStep => ({
  id,
  title: `Step ${id}`,
  fields: [{ id: 'name', label, type: 'text', required: true }],
})

describe('Wizard — the custom body slot (RFC 0080 / EDD Task 5)', () => {
  it('renders a step body in place of its fields', () => {
    const steps: WizardStep[] = [{ id: 'custom', title: 'Custom', fields: [], body: <p>hand-rolled body</p> }]
    render(<Wizard mode={{ type: 'client', steps }} />)

    expect(screen.getByText('hand-rolled body')).toBeInTheDocument()
  })

  it('gates Next on canAdvance when a body is set', async () => {
    const steps: WizardStep[] = [
      { id: 'custom', title: 'Custom', fields: [], body: <p>body</p>, canAdvance: false },
      fieldStep('second', 'Name'),
    ]
    render(<Wizard mode={{ type: 'client', steps }} />)

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('advances a body step once canAdvance is true', async () => {
    const steps: WizardStep[] = [
      { id: 'custom', title: 'Custom', fields: [], body: <p>body</p>, canAdvance: true },
      { id: 'second', title: 'Second', fields: [], body: <p>second body</p> },
    ]
    render(<Wizard mode={{ type: 'client', steps }} />)

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('second body')).toBeInTheDocument()
  })

  it('treats an omitted canAdvance as advanceable', () => {
    const steps: WizardStep[] = [
      { id: 'custom', title: 'Custom', fields: [], body: <p>body</p> },
      fieldStep('second', 'Name'),
    ]
    render(<Wizard mode={{ type: 'client', steps }} />)

    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('labels the final step with finishLabel when one is given', () => {
    const steps: WizardStep[] = [{ id: 'only', title: 'Only', fields: [], body: <p>body</p> }]
    render(<Wizard mode={{ type: 'client', steps, finishLabel: 'Finish' }} />)

    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument()
  })

  it('re-renders a body step from props, so the caller can update it in place', () => {
    const steps = (label: string): WizardStep[] => [{ id: 'custom', title: 'Custom', fields: [], body: <p>{label}</p> }]
    const { rerender } = render(<Wizard mode={{ type: 'client', steps: steps('before') }} />)
    expect(screen.getByText('before')).toBeInTheDocument()

    // The caller rebuilt `steps` — an outcome was chosen, a file was attached. A copy of the
    // step frozen at navigation time would still say "before".
    rerender(<Wizard mode={{ type: 'client', steps: steps('after') }} />)
    expect(screen.getByText('after')).toBeInTheDocument()
  })

  it('picks up a step appended after the first render', async () => {
    const first: WizardStep = { id: 'a', title: 'A', fields: [], body: <p>a body</p> }
    const second: WizardStep = { id: 'b', title: 'B', fields: [], body: <p>b body</p> }
    const { rerender } = render(<Wizard mode={{ type: 'client', steps: [first] }} />)

    // Answering the first step revealed a second — the sidebar and Next must both see it.
    rerender(<Wizard mode={{ type: 'client', steps: [first, second] }} />)
    expect(screen.getByText('B')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('b body')).toBeInTheDocument()
  })

  it('leaves existing field-only wizards untouched', async () => {
    const onComplete = vi.fn()
    render(<Wizard mode={{ type: 'client', steps: [fieldStep('one', 'Name')], onComplete }} />)

    const next = screen.getByRole('button', { name: 'Complete setup' })
    expect(next).toBeDisabled()

    await userEvent.type(screen.getByRole('textbox'), 'Ada')
    expect(next).toBeEnabled()
    await userEvent.click(next)
    expect(onComplete).toHaveBeenCalled()
  })
})
