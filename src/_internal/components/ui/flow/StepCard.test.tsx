import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StepCard, type StepCardHandlers } from './StepCard'
import { type FlowStep } from './types'

const handlers = (overrides: Partial<StepCardHandlers> = {}): StepCardHandlers => ({
  onAnswerQuestion: vi.fn(),
  onSubmitForm: vi.fn(),
  ...overrides,
})

const previewStep = (status: FlowStep['status']): FlowStep => ({
  id: 'p1',
  order: 0,
  phase: 'Preview',
  status,
  kind: 'task',
  toolType: 'preview',
  title: status === 'complete' ? 'Preview updated' : 'Updating preview',
})

describe('StepCard preview action', () => {
  it('shows a Preview button on a completed preview step and fires onOpenPreview', async () => {
    const user = userEvent.setup()
    const onOpenPreview = vi.fn()
    render(<StepCard step={previewStep('complete')} handlers={handlers({ onOpenPreview })} />)

    await user.click(screen.getByRole('button', { name: 'Preview' }))
    expect(onOpenPreview).toHaveBeenCalledTimes(1)
  })

  it('omits the button while the preview step is still active', () => {
    render(<StepCard step={previewStep('active')} handlers={handlers({ onOpenPreview: vi.fn() })} />)
    expect(screen.queryByRole('button', { name: 'Preview' })).not.toBeInTheDocument()
  })

  it('omits the button on a failed preview step', () => {
    render(<StepCard step={previewStep('failed')} handlers={handlers({ onOpenPreview: vi.fn() })} />)
    expect(screen.queryByRole('button', { name: 'Preview' })).not.toBeInTheDocument()
  })

  it('omits the button when onOpenPreview is not wired', () => {
    render(<StepCard step={previewStep('complete')} handlers={handlers()} />)
    expect(screen.queryByRole('button', { name: 'Preview' })).not.toBeInTheDocument()
  })
})
