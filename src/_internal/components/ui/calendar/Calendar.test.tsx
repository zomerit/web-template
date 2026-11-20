import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Calendar } from './Calendar'

const TZ = 'Europe/Berlin'
const ANCHOR = new Date('2026-10-14T10:00:00Z') // Wednesday
const ev = (id: string, start: string, end: string, extra = {}) => ({
  id,
  title: id,
  start: new Date(start),
  end: new Date(end),
  ...extra,
})

const EVENTS = [
  ev('Standup', '2026-10-14T07:00:00Z', '2026-10-14T07:30:00Z'),
  ev('Review', '2026-10-14T07:15:00Z', '2026-10-14T08:00:00Z'),
  ev('Lunch', '2026-10-14T10:00:00Z', '2026-10-14T11:00:00Z'),
  ev('Offsite', '2026-10-14T22:00:00Z', '2026-10-15T22:00:00Z', { allDay: true }),
]

function stubWidth(width: number) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    width,
    height: 40,
    top: 0,
    left: 0,
    right: width,
    bottom: 40,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
}

afterEach(() => vi.restoreAllMocks())

describe('Calendar', () => {
  it('lays overlapping events side by side in week view', () => {
    stubWidth(1200)
    render(<Calendar label="Team" view="week" date={ANCHOR} timeZone={TZ} events={EVENTS} weekStartsOn={1} />)
    const standup = screen.getByRole('button', { name: /^Standup, Wednesday 9:00/ })
    const review = screen.getByRole('button', { name: /^Review, Wednesday 9:15/ })
    expect(standup.style.width).toBe('calc(50% - 4px)')
    expect(review.style.insetInlineStart).toBe('calc(50% + 2px)')
    expect(screen.getByRole('button', { name: /^Lunch/ }).style.width).toBe('calc(100% - 4px)')
    expect(screen.getByRole('button', { name: 'Offsite' })).toBeTruthy()
  })

  it('moves an event 15 minutes with Alt + arrow, and a day with Alt + right', () => {
    stubWidth(1200)
    const onEventChange = vi.fn()
    render(
      <Calendar
        label="Team"
        view="week"
        date={ANCHOR}
        timeZone={TZ}
        events={EVENTS}
        weekStartsOn={1}
        onEventChange={onEventChange}
      />
    )
    const lunch = screen.getByRole('button', { name: /^Lunch/ })
    fireEvent.keyDown(lunch, { key: 'ArrowDown', altKey: true })
    expect(onEventChange).toHaveBeenLastCalledWith({
      id: 'Lunch',
      start: new Date('2026-10-14T10:15:00Z'),
      end: new Date('2026-10-14T11:15:00Z'),
    })
    fireEvent.keyDown(lunch, { key: 'ArrowRight', altKey: true })
    expect(onEventChange.mock.lastCall?.[0].start.toISOString()).toBe('2026-10-15T10:00:00.000Z')
    fireEvent.keyDown(lunch, { key: 'ArrowUp', altKey: true, shiftKey: true })
    expect(onEventChange.mock.lastCall?.[0].end.toISOString()).toBe('2026-10-14T10:45:00.000Z')
  })

  it('shows a month with "+N more", which opens that day', async () => {
    stubWidth(1200)
    const busy = Array.from({ length: 5 }, (_, i) =>
      ev(
        `e${i}`,
        `2026-10-20T${String(i + 6).padStart(2, '0')}:00:00Z`,
        `2026-10-20T${String(i + 6).padStart(2, '0')}:30:00Z`
      )
    )
    const onDateChange = vi.fn()
    const onViewChange = vi.fn()
    render(
      <Calendar
        label="Team"
        view="month"
        date={ANCHOR}
        timeZone={TZ}
        events={busy}
        weekStartsOn={1}
        onDateChange={onDateChange}
        onViewChange={onViewChange}
      />
    )
    const cell = screen.getByRole('gridcell', { name: /October 20/ })
    expect(within(cell).getAllByRole('button')).toHaveLength(4)
    await userEvent.click(within(cell).getByRole('button', { name: '+2 more' }))
    expect(onViewChange).toHaveBeenCalledWith('day')
    expect(onDateChange.mock.lastCall?.[0].toISOString()).toBe('2026-10-20T10:00:00.000Z')
  })

  it('steps the period from its toolbar', async () => {
    stubWidth(1200)
    const onDateChange = vi.fn()
    render(
      <Calendar
        label="Team"
        view="week"
        date={ANCHOR}
        timeZone={TZ}
        events={[]}
        weekStartsOn={1}
        onDateChange={onDateChange}
      />
    )
    expect(screen.getByRole('heading', { name: /Oct 12 – Oct 18, 2026/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onDateChange.mock.lastCall?.[0].toISOString()).toBe('2026-10-21T10:00:00.000Z')
  })

  it('becomes the agenda on a narrow screen', () => {
    stubWidth(500)
    render(<Calendar label="Team" view="week" date={ANCHOR} timeZone={TZ} events={EVENTS} weekStartsOn={1} />)
    expect(screen.getByRole('heading', { name: /Wednesday, October 14/ })).toBeTruthy()
    expect(screen.queryByRole('gridcell')).toBeNull()
  })

  it('reports the instants on screen', () => {
    stubWidth(1200)
    const onRangeChange = vi.fn()
    render(<Calendar label="Team" view="day" date={ANCHOR} timeZone={TZ} events={[]} onRangeChange={onRangeChange} />)
    expect(onRangeChange).toHaveBeenCalledWith({
      start: new Date('2026-10-13T22:00:00Z'),
      end: new Date('2026-10-14T22:00:00Z'),
    })
  })
})
