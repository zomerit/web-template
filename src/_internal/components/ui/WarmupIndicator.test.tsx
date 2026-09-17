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

  it('announces loading while a cold call is slow, and hides once the server answers', () => {
    render(<WarmupIndicator />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => {
      useWarmupStore.getState().requestStarted()
      vi.advanceTimersByTime(800)
    })
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(screen.queryByText(/server/i)).not.toBeInTheDocument()

    act(() => {
      useWarmupStore.getState().requestSettled(0, true)
      vi.advanceTimersByTime(600)
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('adds a visible "Still loading…" note only when the wait runs long', () => {
    render(<WarmupIndicator />)

    act(() => {
      useWarmupStore.getState().requestStarted()
      vi.advanceTimersByTime(800)
    })
    act(() => {
      vi.advanceTimersByTime(6_999)
    })
    expect(screen.queryByText('Still loading…')).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.getByRole('status')).toHaveTextContent('Still loading…')

    act(() => {
      useWarmupStore.getState().requestSettled(0, true)
      vi.advanceTimersByTime(600)
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
