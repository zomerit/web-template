import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormStepBody } from './FormStepBody'
import type { FlowQuestion, FlowStep } from './types'

function formStep(questions: FlowQuestion[]): Extract<FlowStep, { kind: 'form' }> {
  return { id: 's1', order: 0, status: 'blocked', title: 'Question', kind: 'form', questions }
}

const AUTH: FlowQuestion = {
  id: 'auth',
  label: 'Which auth provider?',
  type: 'select',
  options: [
    { value: 'cognito', label: 'Cognito' },
    { value: 'clerk', label: 'Clerk' },
  ],
}

describe('FormStepBody — the Other escape hatch', () => {
  it('answers a select with free text typed into Other', async () => {
    const onAnswerQuestion = vi.fn()
    render(<FormStepBody step={formStep([AUTH])} handlers={{ onAnswerQuestion }} />)

    await userEvent.click(screen.getByRole('radio', { name: 'Other' }))
    expect(onAnswerQuestion).toHaveBeenLastCalledWith('s1', 'auth', '') // the listed pick is dropped

    await userEvent.type(screen.getByRole('textbox'), 'Auth0')
    expect(onAnswerQuestion).toHaveBeenLastCalledWith('s1', 'auth', 'Auth0')
  })

  it('reopens the Other input for an answer that is not one of the options', () => {
    render(<FormStepBody step={formStep([{ ...AUTH, answer: 'Auth0' }])} handlers={{}} />)

    expect(screen.getByRole('textbox')).toHaveValue('Auth0')
    expect(screen.getByRole('radio', { name: 'Other' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Cognito' })).toHaveAttribute('aria-checked', 'false')
  })

  it('picking a listed option closes Other again', async () => {
    const onAnswerQuestion = vi.fn()
    render(<FormStepBody step={formStep([{ ...AUTH, answer: 'Auth0' }])} handlers={{ onAnswerQuestion }} />)

    await userEvent.click(screen.getByRole('radio', { name: 'Clerk' }))
    expect(onAnswerQuestion).toHaveBeenLastCalledWith('s1', 'auth', 'clerk')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('keeps the checked options alongside the free text on a multiselect', async () => {
    const onAnswerQuestion = vi.fn()
    const q: FlowQuestion = { ...AUTH, type: 'multiselect', answer: JSON.stringify(['cognito']) }
    render(<FormStepBody step={formStep([q])} handlers={{ onAnswerQuestion }} />)

    await userEvent.click(screen.getByRole('checkbox', { name: 'Other' }))
    await userEvent.type(screen.getByRole('textbox'), 'X')
    expect(onAnswerQuestion).toHaveBeenLastCalledWith('s1', 'auth', JSON.stringify(['cognito', 'X']))
  })

  it('reads a free-typed answer back once the step has settled', () => {
    const step = { ...formStep([{ ...AUTH, answer: 'Auth0' }]), status: 'complete' as const }
    render(<FormStepBody step={step} handlers={{}} />)

    expect(screen.getByText('Auth0')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })
})
