import { marked } from 'marked'
import { createElement, useEffect, useRef, type ReactNode } from 'react'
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

function attrsToProps(el: Element): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const attr of Array.from(el.attributes)) {
    props[ATTR_MAP[attr.name] ?? attr.name] = attr.value
  }
  return props
}

/** Walk the parsed document, collecting every word in render order. */
function collectWords(nodes: ChildNode[], out: string[]): string[] {
  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      for (const token of tokenize(node.textContent ?? '')) {
        if (token !== '' && !/^\s+$/.test(token)) out.push(token)
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      collectWords(Array.from(node.childNodes), out)
    }
  }
  return out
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
 * Render one parsed-markdown DOM node as React. `counter.i` is a document-wide,
 * monotonically-increasing index used as each node's key. Words at or past
 * `settled` are the freshly-arrived tail and get the entrance animation; the
 * ones before it render bare, so a key shift (which remounts them) is invisible
 * instead of replaying every word's fade at once.
 */
function renderNode(node: ChildNode, counter: { i: number; word: number }, settled: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    if (!text) return null
    return tokenize(text).map((token) => {
      if (token === '') return null
      // Whitespace runs carry layout between inline elements — emit verbatim.
      if (/^\s+$/.test(token)) return token
      const isNew = counter.word++ >= settled
      return (
        <span key={counter.i++} className={isNew ? 'md-fade-word' : undefined}>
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
  const children = Array.from(el.childNodes).map((child) => renderNode(child, counter, settled))
  return createElement(tag, props, children)
}

/**
 * Render streaming markdown so each newly-arrived word fades and unblurs into
 * place (Claude Code / ChatGPT-style), while keeping full markdown formatting —
 * bullets, links, emphasis all render as they stream. Words already on screen
 * never re-animate as more text arrives; only the freshly-mounted tail plays the
 * entrance once.
 *
 * Meant for the live streaming window. Once a turn settles the caller drops
 * `animate` so `Markdown` renders the settled HTML directly (no per-word spans).
 */
export function AnimatedText({ text, className }: AnimatedTextProps) {
  const html = marked.parse(text, { async: false }) as string
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const roots = Array.from(doc.body.childNodes)

  // Words carried over from the last commit — anything beyond them is the tail.
  const prevWords = useRef<string[]>([])
  const words = collectWords(roots, [])
  const settled = settledCount(prevWords.current, words)
  useEffect(() => {
    prevWords.current = words
  })

  const counter = { i: 0, word: 0 }
  const nodes = roots.map((node) => renderNode(node, counter, settled))
  return <div className={cn('markdown', className)}>{nodes}</div>
}
