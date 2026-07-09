import { marked } from 'marked'
import { createElement, type ReactNode } from 'react'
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

/**
 * Render one parsed-markdown DOM node as React, wrapping every word in a fading
 * span. `counter.i` is a document-wide, monotonically-increasing index used as
 * each span's key, so a word already on screen keeps its identity across
 * re-renders and never replays its entrance — only the freshly-arrived tail
 * animates. (Content only grows at the end while streaming, so earlier indices
 * stay put.)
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
        <span key={counter.i++} className="md-fade-word">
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
 * never re-animate as more text arrives; only the freshly-mounted tail plays the
 * entrance once.
 *
 * Meant for the live streaming window. Once a turn settles the caller drops
 * `animate` so `Markdown` renders the settled HTML directly (no per-word spans).
 */
export function AnimatedText({ text, className }: AnimatedTextProps) {
  const html = marked.parse(text, { async: false }) as string
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const counter = { i: 0 }
  const nodes = Array.from(doc.body.childNodes).map((node) => renderNode(node, counter))
  return <div className={cn('markdown', className)}>{nodes}</div>
}
