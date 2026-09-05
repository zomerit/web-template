import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Flow } from './Flow'
import type { FlowStep } from './types'

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.scrollTo = vi.fn()
})

const step = (status: FlowStep['status'] = 'complete'): FlowStep => ({
  id: 's1',
  order: 0,
  status,
  kind: 'markdown',
  title: 'Summary',
  content: 'Done.',
})

const footer = <button type="button">Didn&apos;t work</button>

describe('the flow footer slot (RFC 0024 R7)', () => {
  it('renders after the last step', () => {
    render(<Flow steps={[step()]} footer={footer} />)
    expect(screen.getByRole('button', { name: /didn't work/i })).toBeTruthy()
  })

  it('stays away while the run is in flight — follow-ups belong to a finished turn', () => {
    render(<Flow steps={[step('active')]} working footer={footer} />)
    expect(screen.queryByRole('button', { name: /didn't work/i })).toBeNull()
  })

  it('never appears on the empty state, where there is no turn to follow up on', () => {
    render(<Flow steps={[]} footer={footer} />)
    expect(screen.queryByRole('button', { name: /didn't work/i })).toBeNull()
  })
})
