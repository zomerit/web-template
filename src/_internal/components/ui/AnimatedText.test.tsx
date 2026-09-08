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

/**
 * How many words played a *fresh* entrance in the last update — stamps above
 * the high-water mark the previous render left. Counting fresh stamps rather
 * than diffing them ignores the slots React remounted (positional keys shift
 * when a row drops), which carry no stamp but are not animating either.
 */
const replayed = (before: (string | null)[], after: (string | null)[]) => {
  const highWater = Math.max(0, ...before.map((v) => Number(v ?? 0)))
  return after.filter((v) => Number(v ?? 0) > highWater).length
}

describe('AnimatedText — a chunk landing mid-word', () => {
  // The reported defect: the Flow's "Analyzing" card blanked on almost every
  // streamed chunk. Chunks are byte-sized, not word-sized, so most of them
  // rewrite the last word ("Now I w" → "Now I will"). Alignment used to be
  // all-or-nothing, so a rewritten tail word left *no* anchor matching and the
  // whole body replayed its entrance at once — text hidden again and again for
  // as long as the stream kept arriving.
  it('leaves the settled words above it alone', () => {
    const { container, rerender } = render(<AnimatedText text={'- Read: Bar.tsx\n- Now I w'} />)
    const before = entrances(container)

    rerender(<AnimatedText text={'- Read: Bar.tsx\n- Now I will'} />)

    expect(words(container)).toEqual(['Read:', 'Bar.tsx', 'Now', 'I', 'will'])
    // Nothing replays — not even the growing word, whose entrance is still
    // running. Restarting it every few bytes is what made the tail strobe.
    expect(replayed(before, entrances(container))).toBe(0)
  })

  it('still animates the next whole word once it arrives', () => {
    const { container, rerender } = render(<AnimatedText text={'- Now I will'} />)
    const before = entrances(container)

    rerender(<AnimatedText text={'- Now I will s'} />)

    expect(replayed(before, entrances(container))).toBe(1)
  })

  it('re-anchors a dropped row and a rewritten tail word in the same update', () => {
    // Both at once — the bounded window sheds its first row exactly as the next
    // chunk extends the last word.
    const { container, rerender } = render(<AnimatedText text={'- one\n- two\n- three fo'} />)
    const before = entrances(container)

    rerender(<AnimatedText text={'- two\n- three four\n- fi'} />)

    expect(words(container)).toEqual(['two', 'three', 'four', 'fi'])
    // Only the new row's word animates; the shifted-up rows and the extended
    // "fo" → "four" stay put.
    expect(replayed(before, entrances(container))).toBe(1)
  })
})
