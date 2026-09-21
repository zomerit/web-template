import { render, screen } from '@testing-library/react'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PHONE_LANDSCAPE_QUERY } from '../../lib/portrait-lock'
import { OrientationGate } from './OrientationGate'

/** A matchMedia whose result for PHONE_LANDSCAPE_QUERY can be flipped, firing `change` listeners. */
function stubOrientation(initial: boolean) {
  const listeners = new Set<() => void>()
  const mql = {
    get matches() {
      return current
    },
    media: PHONE_LANDSCAPE_QUERY,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }
  let current = initial
  window.matchMedia = ((media: string) =>
    media === PHONE_LANDSCAPE_QUERY ? mql : { ...mql, matches: false, media }) as unknown as typeof window.matchMedia
  return {
    rotate(next: boolean) {
      current = next
      act(() => listeners.forEach((fn) => fn()))
    },
    listenerCount: () => listeners.size,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('OrientationGate', () => {
  it('renders nothing on a screen that is not a sideways phone', () => {
    stubOrientation(false)
    const { container } = render(<OrientationGate />)
    expect(container).toBeEmptyDOMElement()
  })

  it('covers the app and asks for portrait while the phone is sideways', () => {
    stubOrientation(true)
    render(<OrientationGate />)
    expect(screen.getByRole('alert')).toHaveTextContent('Turn your phone upright')
  })

  it('uncovers it again when the phone comes back up', () => {
    const orientation = stubOrientation(true)
    render(<OrientationGate />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    orientation.rotate(false)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('drops its listener on unmount', () => {
    const orientation = stubOrientation(false)
    const { unmount } = render(<OrientationGate />)
    unmount()
    expect(orientation.listenerCount()).toBe(0)
  })
})
