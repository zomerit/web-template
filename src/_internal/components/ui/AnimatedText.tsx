import { marked } from 'marked'
import { createElement, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cn } from '../../lib'

marked.setOptions({ gfm: true, breaks: true })

interface AnimatedTextProps {
  /** The full markdown streamed so far — grows as more tokens arrive. */
  text: string
  className?: string
}

/** Split into words and the whitespace between them, keeping the separators. */
function tokenize(text: string): string[] {
  return text.split(/(\s+)/)
}

/** HTML void elements — rendered without children. */
const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'wbr'])

/** HTML attribute → React prop name for the few attributes marked emits. */
const ATTR_MAP: Record<string, string> = {
  class: 'className',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
}

/** Marks a word span, so the entrance pass can find them all in document order. */
const WORD_ATTR = 'data-word'
/**
 * Which entrance a word is playing. The fade class can never be *removed* (that
 * would cut a running fade short and snap the word to full opacity), so it is a
 * permanent marker that says nothing about replays. This counter does: a word
 * whose stamp is unchanged did not re-animate.
 */
const ENTRANCE_ATTR = 'data-entrance'
const FADE_CLASS = 'md-fade-word'

function attrsToProps(el: Element): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const attr of Array.from(el.attributes)) {
    props[ATTR_MAP[attr.name] ?? attr.name] = attr.value
  }
  return props
}

/**
 * How many leading words of `next` were already on screen last render.
 *
 * Streaming grows the text at the end, so the naive answer is the length of the
 * common prefix. But a caller with a bounded window (the Flow's "Analyzing" box
 * keeps only its last N rows) also drops rows off the *front*, which shifts
 * every remaining word left. So the previous words are re-anchored first: find
 * the smallest number of dropped leading words after which `prev` still lines
 * up with `next`, and treat everything it covers as settled.
 */
function settledCount(prev: string[], next: string[]): number {
  for (let drop = 0; drop <= prev.length; drop++) {
    const kept = prev.length - drop
    let aligned = true
    for (let i = 0; i < kept; i++) {
      if (prev[drop + i] !== next[i]) {
        aligned = false
        break
      }
    }
    if (aligned) return Math.min(kept, next.length)
  }
  return 0
}

/**
 * Render one parsed-markdown DOM node as React, wrapping every word in a span.
 * `counter.i` is a document-wide, monotonically-increasing index used as each
 * node's key. Whether a word animates is decided after commit, not here — see
 * the entrance pass in `AnimatedText`.
 */
function renderNode(node: ChildNode, counter: { i: number }): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    if (!text) return null
    return tokenize(text).map((token) => {
      if (token === '') return null
      // Whitespace runs carry layout between inline elements — emit verbatim.
      if (/^\s+$/.test(token)) return token
      return (
        <span key={counter.i++} {...{ [WORD_ATTR]: '' }}>
          {token}
        </span>
      )
    })
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null

  const el = node as Element
  const tag = el.tagName.toLowerCase()
  const props = attrsToProps(el)
  props.key = `e${counter.i++}`
  if (VOID_TAGS.has(tag)) return createElement(tag, props)
  const children = Array.from(el.childNodes).map((child) => renderNode(child, counter))
  return createElement(tag, props, children)
}

/**
 * Render streaming markdown so each newly-arrived word fades and unblurs into
 * place (Claude Code / ChatGPT-style), while keeping full markdown formatting —
 * bullets, links, emphasis all render as they stream. Words already on screen
 * never re-animate as more text arrives; only the freshly-arrived tail plays the
 * entrance once.
 *
 * Meant for the live streaming window. Once a turn settles the caller drops
 * `animate` so `Markdown` renders the settled HTML directly (no per-word spans).
 */
export function AnimatedText({ text, className }: AnimatedTextProps) {
  const html = marked.parse(text, { async: false }) as string
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const roots = Array.from(doc.body.childNodes)

  const containerRef = useRef<HTMLDivElement>(null)
  const prevWords = useRef<string[]>([])
  const entrances = useRef(0)

  /*
   * The entrance pass. Which words are new is a function of the *previous*
   * render, which is state a render may not read, so the class is applied to
   * the committed DOM instead of rendered.
   *
   * Applying it here also decouples the entrance from reconciliation, which is
   * what was broken: keys are positional, so dropping a row off the front of a
   * bounded window shifted every following key, remounted whole list items and
   * replayed the fade across the entire body at once. Layout timing (not
   * `useEffect`) so a word is never painted at rest before it animates.
   */
  useLayoutEffect(() => {
    const root = containerRef.current
    if (!root) return
    const spans = Array.from(root.querySelectorAll<HTMLSpanElement>(`[${WORD_ATTR}]`))
    const words = spans.map((el) => el.textContent ?? '')
    const settled = settledCount(prevWords.current, words)
    prevWords.current = words

    for (let i = settled; i < spans.length; i++) {
      const el = spans[i]
      // A fresh node just animates. A node React kept and re-texted still
      // carries the class from its previous word, and re-adding a class it
      // already has replays nothing — so restart it deliberately.
      if (el.classList.contains(FADE_CLASS)) {
        el.classList.remove(FADE_CLASS)
        void el.offsetWidth
      }
      el.classList.add(FADE_CLASS)
      el.setAttribute(ENTRANCE_ATTR, String((entrances.current += 1)))
    }
  })

  const counter = { i: 0 }
  const nodes = roots.map((node) => renderNode(node, counter))
  return (
    <div ref={containerRef} className={cn('markdown', className)}>
      {nodes}
    </div>
  )
}
