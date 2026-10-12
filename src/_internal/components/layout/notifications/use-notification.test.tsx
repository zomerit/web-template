import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createNotificationStore, visible } from './notification-store'
import { NotificationSurfaceContext } from './NotificationSurfaceContext'
import { shellNotifications } from './shell-notifications'
import { useNotification } from './use-notification'

const titles = (s: ReturnType<typeof createNotificationStore>) => visible(s.getSnapshot()).map((e) => e.item.title)

function Probe({ title, second }: { title?: string; second?: string }) {
  useNotification(title ? { type: 'info', title } : null)
  useNotification(second ? { type: 'warning', title: second } : false)
  return null
}

describe('useNotification', () => {
  it('mounts, updates and unmounts with the component', () => {
    const store = createNotificationStore()
    const wrap = (title: string) => (
      <NotificationSurfaceContext value={store}>
        <Probe title={title} />
      </NotificationSurfaceContext>
    )
    const { rerender, unmount } = render(wrap('one'))
    expect(titles(store)).toEqual(['one'])
    rerender(wrap('two'))
    expect(titles(store)).toEqual(['two'])
    unmount()
    expect(titles(store)).toEqual([])
  })

  it('reaches the nearest of two nested surfaces', () => {
    const outer = createNotificationStore()
    const inner = createNotificationStore()
    render(
      <NotificationSurfaceContext value={outer}>
        <NotificationSurfaceContext value={inner}>
          <Probe title="deep" />
        </NotificationSurfaceContext>
      </NotificationSurfaceContext>
    )
    expect(titles(inner)).toEqual(['deep'])
    expect(titles(outer)).toEqual([])
  })

  it('falls back to the shell without a surface', () => {
    const { unmount } = render(<Probe title="shell" />)
    expect(titles(shellNotifications)).toEqual(['shell'])
    unmount()
    expect(titles(shellNotifications)).toEqual([])
  })

  it('gives two entries when called twice', () => {
    const store = createNotificationStore()
    render(
      <NotificationSurfaceContext value={store}>
        <Probe title="a" second="b" />
      </NotificationSurfaceContext>
    )
    expect(titles(store)).toEqual(['b', 'a'])
  })
})
