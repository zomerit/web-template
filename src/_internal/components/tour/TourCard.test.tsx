import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TourCard, type TourCardProps } from './TourCard'
import type { Tour } from './tour-types'

const tour: Tour = {
  id: 'users-page',
  title: 'People and roles',
  description: 'Invite people and decide what they can do.',
  trigger: 'link',
  desktop: [
    { id: 'open', title: 'Users lives in the Explorer', body: 'Open Explorer, then Users.' },
    { id: 'invite', title: 'Invite someone', body: 'Invite sends a sign-in link.' },
  ],
  mobile: false,
}

function renderCard(overrides: Partial<TourCardProps> = {}) {
  const handlers = {
    onSound: vi.fn(),
    onStart: vi.fn(),
    onDecline: vi.fn(),
    onNext: vi.fn(),
    onBack: vi.fn(),
    onSkip: vi.fn(),
    onClose: vi.fn(),
    onOtherVersion: vi.fn(),
  }
  const props: TourCardProps = {
    mode: 'intro',
    tour,
    index: 0,
    count: 2,
    dock: 'center',
    variant: 'desktop',
    soundMuted: false,
    ...handlers,
    ...overrides,
  }
  const result = render(<TourCard {...props} />)
  return { ...result, handlers, props }
}

describe('TourCard', () => {
  it('the intro is a named dialog with Start and Not now, and Start takes focus', async () => {
    const { handlers } = renderCard()
    const dialog = screen.getByRole('dialog', { name: 'People and roles' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(handlers.onDecline).toHaveBeenCalled()
  })

  it('a first step has no Back; a last step says Done', () => {
    const { rerender, props } = renderCard({ mode: 'step', step: tour.desktop[0], index: 0 })
    expect(screen.getByRole('dialog', { name: 'Users lives in the Explorer' })).toBeInTheDocument()
    expect(screen.getByText('1 of 2')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument()

    rerender(<TourCard {...props} mode="step" step={tour.desktop[1]} index={1} />)
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Skip tour' })).toBeInTheDocument()
  })

  it('the sound toggle reports its state', async () => {
    const { handlers, rerender, props } = renderCard()
    const toggle = screen.getByRole('button', { name: 'Sound' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(toggle)
    expect(handlers.onSound).toHaveBeenCalledWith(true)
    rerender(<TourCard {...props} soundMuted />)
    expect(screen.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows the skip notice only when told which anchor was missing', () => {
    const { rerender, props } = renderCard({ mode: 'step', step: tour.desktop[0] })
    expect(screen.queryByText('Step skipped')).toBeNull()
    rerender(<TourCard {...props} mode="step" step={tour.desktop[0]} skippedAnchor="nav:/explorer" />)
    expect(screen.getByText('Step skipped')).toBeInTheDocument()
    expect(screen.getByText(/Target not found: nav:\/explorer/)).toBeInTheDocument()
  })

  it('the outro shows the replay hint and closes', async () => {
    const { handlers } = renderCard({ mode: 'outro', replayHint: 'Replay it from Get help.' })
    expect(screen.getByText('Replay it from Get help.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(handlers.onClose).toHaveBeenCalled()
  })

  it('offers the other version after a size change, and says when a tour is computer-only', async () => {
    const { handlers, rerender, props } = renderCard({ mode: 'other-version' })
    await userEvent.click(screen.getByRole('button', { name: 'Start again' }))
    expect(handlers.onOtherVersion).toHaveBeenCalled()
    rerender(<TourCard {...props} mode="desktop-only" />)
    expect(screen.getByText('This tour is best seen on a computer.')).toBeInTheDocument()
  })
})
