import { marked } from 'marked'

/**
 * Flatten a markdown string to the text a reader sees.
 *
 * Model-written prose (a plan summary, a decision's question) is rendered with
 * `Markdown`, but the same string is sometimes also needed as a plain attribute
 * value — an `aria-label`, a `title`, a document title. Passing the raw source
 * there makes a screen reader announce the syntax ("star star subtopics star
 * star"), so strip it to the rendered text instead.
 *
 * Inline-only: block structure (lists, headings) collapses to its text, which is
 * what an attribute can carry anyway.
 */
export function markdownToText(content: string): string {
  const html = marked.parseInline(content, { async: false }) as string
  if (typeof DOMParser === 'undefined') return html
  // A DOMParser document is inert. Setting `innerHTML` on an element of the live document is
  // not: model-written `<img src=x onerror=…>` would load and run its handler.
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return (doc.body.textContent ?? '').trim()
}
