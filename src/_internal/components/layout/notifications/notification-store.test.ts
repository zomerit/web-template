import { describe, expect, expectTypeOf, it } from 'vitest'
import type { NotificationItem } from '../../ui/notification-item'
import { createNotificationStore, visible } from './notification-store'

const ids = (s: ReturnType<typeof createNotificationStore>, ...more: ReturnType<typeof createNotificationStore>[]) =>
  visible(s.getSnapshot(), ...more.map((m) => m.getSnapshot())).map((e) => e.key)

describe('notification store', () => {
  it('orders by severity, then first seen', () => {
    const s = createNotificationStore()
    s.set('a', { type: 'info', title: 'a' })
    s.set('b', { type: 'success', title: 'b' })
    s.set('c', { type: 'error', title: 'c' })
    s.set('d', { type: 'warning', title: 'd' })
    s.set('e', { type: 'warning', title: 'e' })
    expect(ids(s)).toEqual(['c', 'd', 'e', 'a', 'b'])
  })

  it('keeps first-seen order across updates', () => {
    const s = createNotificationStore()
    s.set('a', { type: 'warning', title: '1' })
    s.set('b', { type: 'warning', title: '2' })
    // eslint-disable-next-line sonarjs/no-element-overwrite -- setting the same id again is the point
    s.set('a', { type: 'warning', title: '1 again' })
    expect(ids(s)).toEqual(['a', 'b'])
  })

  it('removes with null', () => {
    const s = createNotificationStore()
    s.set('a', { type: 'info', title: 'a' })
    // eslint-disable-next-line sonarjs/no-element-overwrite -- removing what was just set is the point
    s.set('a', null)
    expect(ids(s)).toEqual([])
  })

  it('dedupes by id across sources, keeping the most severe', () => {
    const surface = createNotificationStore()
    const shell = createNotificationStore()
    surface.set('p', { id: 'x', type: 'info', title: 'info' })
    shell.set('q', { id: 'x', type: 'error', title: 'error' })
    const out = visible(surface.getSnapshot(), shell.getSnapshot())
    expect(out).toHaveLength(1)
    expect(out[0].item.type).toBe('error')
  })

  it('hides a closed id', () => {
    const s = createNotificationStore()
    s.set('a', { id: 'x', type: 'info', title: 'a', closable: true })
    s.close('x')
    expect(ids(s)).toEqual([])
  })

  it('only emits when something changes', () => {
    const s = createNotificationStore()
    let calls = 0
    s.subscribe(() => calls++)
    s.set('missing', null)
    s.setExpanded(false)
    s.setPinned(true)
    expect(calls).toBe(0)
  })
})

describe('NotificationItem type', () => {
  it('needs text, and an id to be closable', () => {
    expectTypeOf<{ type: 'info' }>().not.toExtend<NotificationItem>()
    expectTypeOf<{ type: 'info'; title: string; closable: true }>().not.toExtend<NotificationItem>()
    expectTypeOf<{ type: 'info'; message: string; closable: true; id: string }>().toExtend<NotificationItem>()
  })
})
