import { createRef } from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createClickSound } from './click-sound'
import { TourPointer, type TourPointerHandle } from './TourPointer'

describe('TourPointer', () => {
  it('is decoration, and draws a cursor or a finger by kind', () => {
    const { container, rerender } = render(<TourPointer kind="cursor" />)
    const root = container.querySelector('[data-component="TourPointer"]')!
    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(root.querySelector('svg')).not.toBeNull()
    rerender(<TourPointer kind="finger" />)
    expect(container.querySelector('[data-component="TourPointer"] svg')).toBeNull()
    expect(container.querySelector('[data-kind="finger"]')).not.toBeNull()
  })

  it('places instantly where it cannot animate (jsdom)', async () => {
    const ref = createRef<TourPointerHandle>()
    const { container } = render(<TourPointer kind="cursor" ref={ref} />)
    await act(() => ref.current!.glideTo({ x: 300, y: 200 }, new AbortController().signal))
    const root = container.querySelector<HTMLElement>('[data-component="TourPointer"]')!
    expect(root.style.transform).toBe('translate(300px, 200px)')
    expect(ref.current!.position()).toEqual({ x: 300, y: 200 })
    await act(() => ref.current!.press(new AbortController().signal))
  })
})

describe('createClickSound', () => {
  afterEach(() => localStorage.clear())

  it('does nothing without an AudioContext', () => {
    const sound = createClickSound()
    expect(() => {
      sound.unlock()
      sound.play()
    }).not.toThrow()
  })

  it('remembers mute on this device', () => {
    createClickSound().setMuted(true)
    expect(localStorage.getItem('tour:sound')).toBe('off')
    expect(createClickSound().muted()).toBe(true)
    createClickSound().setMuted(false)
    expect(createClickSound().muted()).toBe(false)
  })

  it('a muted sound never creates an audio context', () => {
    let created = 0
    const original = (globalThis as { AudioContext?: unknown }).AudioContext
    ;(globalThis as { AudioContext?: unknown }).AudioContext = class {
      constructor() {
        created++
      }
    }
    try {
      const sound = createClickSound()
      sound.setMuted(true)
      sound.unlock()
      sound.play()
      expect(created).toBe(0)
    } finally {
      ;(globalThis as { AudioContext?: unknown }).AudioContext = original
    }
  })
})
