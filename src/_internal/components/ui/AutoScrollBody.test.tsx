import { fireEvent, render } from '@testing-library/react'
import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AutoScrollBody } from './AutoScrollBody'

/** jsdom reports 0 for every layout box — give the scroller a real geometry. */
function measure(el: HTMLElement, { scrollHeight, clientHeight }: { scrollHeight: number; clientHeight: number }) {
  Object.defineProperty(el, 'scrollHeight', { value: scrollHeight, configurable: true })
  Object.defineProperty(el, 'clientHeight', { value: clientHeight, configurable: true })
}

const scroller = (container: HTMLElement) => container.firstElementChild!.firstElementChild as HTMLDivElement

/** Let the MutationObserver callback and its coalescing frame run. */
async function settle() {
  await act(async () => {
    await Promise.resolve()
    vi.advanceTimersByTime(32)
  })
}

describe('AutoScrollBody — follows the tail without trapping the reader', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // jsdom's rAF is timer-backed; make it deterministic under fake timers.
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 16))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
    return () => {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })

  it('scrolls new content into view while the reader is parked at the end', async () => {
    const { container, rerender } = render(
      <AutoScrollBody>
        <p>one</p>
      </AutoScrollBody>
    )
    const el = scroller(container)
    measure(el, { scrollHeight: 400, clientHeight: 100 })

    rerender(
      <AutoScrollBody>
        <p>one</p>
        <p>two</p>
      </AutoScrollBody>
    )
    await settle()

    expect(el.scrollTop).toBe(400)
  })

  it('stops following once the reader scrolls up, and resumes at the end', async () => {
    const { container, rerender } = render(
      <AutoScrollBody>
        <p>one</p>
      </AutoScrollBody>
    )
    const el = scroller(container)
    measure(el, { scrollHeight: 400, clientHeight: 100 })

    // The reader scrolls back to read an earlier row.
    el.scrollTop = 50
    fireEvent.scroll(el)

    rerender(
      <AutoScrollBody>
        <p>one</p>
        <p>two</p>
      </AutoScrollBody>
    )
    await settle()
    expect(el.scrollTop).toBe(50)

    // Back at the end, following picks up again.
    el.scrollTop = 300
    fireEvent.scroll(el)
    rerender(
      <AutoScrollBody>
        <p>one</p>
        <p>two</p>
        <p>three</p>
      </AutoScrollBody>
    )
    await settle()
    expect(el.scrollTop).toBe(400)
  })
})
