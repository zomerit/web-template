import { useEffect, useState } from 'react'
import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isBehindModal, isShown, queryAnchor, revealElement, waitForAnchor } from './find-anchor'

// jsdom lays nothing out: every box is 0×0. Give elements a box, and let display/hidden decide.
const originalRect = Element.prototype.getBoundingClientRect
beforeEach(() => {
  Element.prototype.getBoundingClientRect = function () {
    return { top: 10, left: 10, width: 40, height: 20, right: 50, bottom: 30, x: 10, y: 10 } as DOMRect
  }
})
afterEach(() => {
  Element.prototype.getBoundingClientRect = originalRect
})

function LateAnchor({ delayMs }: { delayMs: number }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShown(true), delayMs)
    return () => clearTimeout(t)
  }, [delayMs])
  return shown ? <button data-tour="late">Late</button> : null
}

describe('isShown / queryAnchor', () => {
  it('picks the shown one of two', () => {
    const { getByText } = render(
      <>
        <div style={{ display: 'none' }}>
          <a data-tour="nav:/explorer">Rail</a>
        </div>
        <a data-tour="nav:/explorer">Bar</a>
      </>
    )
    expect(queryAnchor('nav:/explorer')).toBe(getByText('Bar'))
  })

  it('ignores hidden, inert and aria-hidden subtrees', () => {
    render(
      <>
        <div aria-hidden="true">
          <button data-tour="a">a</button>
        </div>
        <div hidden>
          <button data-tour="b">b</button>
        </div>
        <div inert>
          <button data-tour="c">c</button>
        </div>
      </>
    )
    expect(queryAnchor('a')).toBeNull()
    expect(queryAnchor('b')).toBeNull()
    expect(queryAnchor('c')).toBeNull()
  })

  it('tells what an open modal hides from what the page itself hides', () => {
    render(
      <>
        {/* As the modal library leaves everything beside an open modal. */}
        <div aria-hidden="true" data-aria-hidden="true">
          <button data-tour="on-the-page">on the page</button>
          <div style={{ display: 'none' }}>
            <button data-tour="rail">rail</button>
          </div>
        </div>
        <div aria-hidden="true">
          <button data-tour="decoration">decoration</button>
        </div>
      </>
    )
    expect(queryAnchor('on-the-page')).toBeNull()
    expect(isBehindModal('on-the-page')).toBe(true)
    expect(isBehindModal('rail')).toBe(false)
    expect(isBehindModal('decoration')).toBe(false)
    expect(isBehindModal('nowhere')).toBe(false)
  })

  it('treats an empty box as not shown', () => {
    const { getByText } = render(<button data-tour="x">x</button>)
    const el = getByText('x')
    el.getBoundingClientRect = () => ({ width: 0, height: 0 }) as DOMRect
    expect(isShown(el)).toBe(false)
  })

  it('finds anchors whose names carry a colon and a slash', () => {
    const { getByText } = render(<button data-tour="page-action:new">New</button>)
    expect(queryAnchor('page-action:new')).toBe(getByText('New'))
  })
})

describe('waitForAnchor', () => {
  it('waits for an anchor mounted later', async () => {
    render(<LateAnchor delayMs={100} />)
    const el = await waitForAnchor('late', { timeoutMs: 2000, signal: new AbortController().signal })
    expect(el?.textContent).toBe('Late')
  })

  it('resolves null after the timeout', async () => {
    const el = await waitForAnchor('never', { timeoutMs: 50, signal: new AbortController().signal })
    expect(el).toBeNull()
  })

  it('resolves null on abort', async () => {
    const controller = new AbortController()
    const promise = waitForAnchor('never', { timeoutMs: 5000, signal: controller.signal })
    controller.abort()
    expect(await promise).toBeNull()
  })
})

describe('revealElement', () => {
  it('scrolls the element into view, instantly when asked', async () => {
    const { getByText } = render(<button data-tour="x">x</button>)
    const el = getByText('x')
    const scrollIntoView = vi.fn()
    el.scrollIntoView = scrollIntoView
    await revealElement(el, { instant: true, signal: new AbortController().signal })
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', inline: 'nearest', behavior: 'auto' })
  })

  it('waits for the box to be still when animated', async () => {
    const { getByText } = render(<button data-tour="x">x</button>)
    const el = getByText('x')
    el.scrollIntoView = vi.fn()
    await revealElement(el, { instant: false, signal: new AbortController().signal })
    expect(el.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
  })
})
