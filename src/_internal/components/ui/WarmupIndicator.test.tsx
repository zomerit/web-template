import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWarmupStore } from '../../store/warmup'
import { WarmupIndicator } from './WarmupIndicator'

describe('WarmupIndicator', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useWarmupStore.setState({ lastAnsweredAt: null, coldRequests: 0, epoch: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the waking pill while a cold call is slow, and hides once the server answers', () => {
    render(<WarmupIndicator />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => {
      useWarmupStore.getState().requestStarted()
      vi.advanceTimersByTime(800)
    })
    expect(screen.getByText('Waking up the server…')).toBeInTheDocument()

    act(() => {
      useWarmupStore.getState().requestSettled(0, true)
      vi.advanceTimersByTime(600)
    })
    expect(screen.queryByText('Waking up the server…')).not.toBeInTheDocument()
  })
})
