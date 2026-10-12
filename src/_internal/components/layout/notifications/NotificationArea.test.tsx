import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NotificationItem } from '../../ui/notification-item'
import { createNotificationStore } from './notification-store'
import { NotificationArea } from './NotificationArea'
import { NotificationSurfaceContext } from './NotificationSurfaceContext'
import { useNotification } from './use-notification'

let surfaceHeight = 0
let itemHeight = 40

beforeEach(() => {
  surfaceHeight = 0
  itemHeight = 40
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => surfaceHeight)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => itemHeight)
})
afterEach(() => vi.restoreAllMocks())

const note = (type: NotificationItem['type'], title: string, extra: Partial<NotificationItem> = {}) =>
  ({ type, title, ...extra }) as NotificationItem

function setup(items: NotificationItem[]) {
  const store = createNotificationStore()
  items.forEach((item, i) => store.set(`k${i}`, item))
  const view = render(
    <div>
      <NotificationArea store={store} />
    </div>
  )
  return { store, ...view }
}

const region = () => screen.getByRole('region', { name: 'Notifications' })
const shownTitles = () =>
  Array.from(
    region().querySelectorAll('[data-part="list"] [data-part="message"] > div:first-child'),
    (el) => el.textContent
  )

describe('NotificationArea', () => {
  it('renders nothing when empty', () => {
    const { container } = setup([])
    expect(container.querySelector('[data-component="NotificationArea"]')).toBeNull()
  })

  it('orders error, warning, info, success, then first seen', () => {
    setup([
      note('success', 't-success'),
      note('info', 't-info'),
      note('warning', 't-warning-1'),
      note('error', 't-error'),
      note('warning', 't-warning-2'),
    ])
    expect(shownTitles()).toEqual(['t-error', 't-warning-1', 't-warning-2', 't-info', 't-success'])
  })

  it('shows one id once even from two sources', () => {
    setup([note('info', 't-same', { id: 'x' }), note('info', 't-same', { id: 'x' })])
    expect(shownTitles()).toEqual(['t-same'])
  })

  it('folds to one when the surface is short, and expands and collapses', async () => {
    surfaceHeight = 100
    setup([note('error', 't-a'), note('warning', 't-b'), note('info', 't-c')])
    expect(shownTitles()).toEqual(['t-a'])
    const fold = screen.getByRole('button', { name: 'Show 2 more notifications' })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(fold)
    expect(shownTitles()).toEqual(['t-a', 't-b', 't-c'])
    const less = screen.getByRole('button', { name: 'Show less' })
    expect(less).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(less)
    expect(shownTitles()).toEqual(['t-a'])
  })

  it('closes a closable item and keeps it closed across re-renders', async () => {
    const store = createNotificationStore()
    function Probe() {
      useNotification(note('info', 't-closable', { id: 'c', closable: true }))
      return null
    }
    const { rerender } = render(
      <NotificationSurfaceContext value={store}>
        <Probe />
        <NotificationArea />
      </NotificationSurfaceContext>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText('t-closable')).toBeNull()
    rerender(
      <NotificationSurfaceContext value={store}>
        <Probe />
        <NotificationArea />
      </NotificationSurfaceContext>
    )
    expect(screen.queryByText('t-closable')).toBeNull()
  })

  it('calls onClose', async () => {
    const onClose = vi.fn()
    setup([note('info', 't-a', { onClose })])
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('announces a new error once, folded or not', () => {
    surfaceHeight = 100
    const { store, rerender } = setup([note('info', 't-a'), note('error', 't-folded-error', { id: 'e' })])
    const assertive = () => region().querySelector('[aria-live="assertive"]')
    expect(assertive()).toHaveTextContent('t-folded-error')
    act(() => store.set('k9', note('warning', 't-warn')))
    expect(assertive()).toHaveTextContent('t-warn')
    rerender(
      <div>
        <NotificationArea store={store} />
      </div>
    )
    expect(store.announced.size).toBe(3)
  })

  it('unpins when the first notification is taller than a third of the surface', () => {
    surfaceHeight = 90
    itemHeight = 40
    const { store } = setup([note('error', 't-a')])
    expect(store.getSnapshot().pinned).toBe(false)
  })
})
