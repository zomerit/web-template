import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AnimatedText } from './AnimatedText'

const words = (root: HTMLElement) => Array.from(root.querySelectorAll('[data-word]')).map((el) => el.textContent)

/**
 * The entrance each word *slot* is playing, in document order. The fade class is
 * never removed once applied (removing it would cut a running fade short), so a
 * changed stamp, not the class, is what says a slot re-animated.
 *
 * Slots, not words: keys are positional, so React reuses a span and re-texts it.
 * A word that shifts left into a slot which already finished animating is
 * precisely the case that must *not* replay.
 */
const entrances = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('[data-word]')).map((el) => el.getAttribute('data-entrance'))

describe('AnimatedText — only the freshly-arrived tail animates', () => {
  it('plays an entrance for every word on the first render', () => {
    const { container } = render(<AnimatedText text="- one two" />)
    expect(words(container)).toEqual(['one', 'two'])
    expect(entrances(container)).toEqual(['1', '2'])
  })

  it('leaves the words already on screen alone as the text grows', () => {
    const { container, rerender } = render(<AnimatedText text="- one two" />)
    const before = entrances(container)

    rerender(<AnimatedText text="- one two three" />)

    expect(words(container)).toEqual(['one', 'two', 'three'])
    expect(entrances(container).slice(0, 2)).toEqual(before)
    expect(entrances(container)[2]).not.toBe(before[1])
  })

  it('leaves surviving rows alone when one slides off the top of the window', () => {
    // What the Flow's "Analyzing" box does: a bounded window that drops rows off
    // the front while appending at the end. Replaying the entrance for every
    // word that shifted is the whole-body flicker this guards against.
    const { container, rerender } = render(<AnimatedText text={'- one\n- two\n- three'} />)
    const before = entrances(container)

    rerender(<AnimatedText text={'- two\n- three\n- four'} />)

    expect(words(container)).toEqual(['two', 'three', 'four'])
    // The two surviving rows shifted up into already-settled slots: no replay.
    expect(entrances(container).slice(0, 2)).toEqual(before.slice(0, 2))
    // Only the newly-arrived row animates.
    expect(entrances(container)[2]).not.toBe(before[2])
  })
})
