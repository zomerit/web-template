import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AnimatedText } from './AnimatedText'

/** The words currently playing the entrance animation. */
const fading = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('.md-fade-word')).map((el) => el.textContent)

describe('AnimatedText — only the freshly-arrived tail animates', () => {
  it('animates every word on the first render', () => {
    const { container } = render(<AnimatedText text="- one two" />)
    expect(fading(container)).toEqual(['one', 'two'])
  })

  it('animates only the appended words as the text grows', () => {
    const { container, rerender } = render(<AnimatedText text="- one two" />)
    rerender(<AnimatedText text="- one two three" />)
    expect(fading(container)).toEqual(['three'])
  })

  it('leaves surviving rows settled when one slides off the top of the window', () => {
    // What the Flow's "Analyzing" box does: a bounded window that drops rows off
    // the front while appending at the end. Re-animating everything that shifted
    // is the whole-body flicker this guards against.
    const { container, rerender } = render(<AnimatedText text={'- one\n- two\n- three'} />)
    rerender(<AnimatedText text={'- two\n- three\n- four'} />)
    expect(fading(container)).toEqual(['four'])
  })
})
