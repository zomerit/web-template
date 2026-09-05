import { useEffect, useRef } from 'react'
import { marked } from 'marked'
import { cn } from '../../lib'
import { AnimatedText } from './AnimatedText'
import { FILE_REF_PREFIX } from '@internal/constants'
import type { FileUrlResolver } from '@internal/lib'

marked.setOptions({ gfm: true, breaks: true })

interface MarkdownProps {
  /** Raw markdown source. */
  content: string
  className?: string
  /**
   * While a turn is still streaming, reveal newly-arrived words with a
   * fade/blur-in (plain text, no markdown parsing). Turn off once settled so
   * the content renders with full markdown formatting.
   */
  animate?: boolean
  /**
   * Parse only inline markdown (emphasis, code spans, links) and render into a
   * `<span>` — for short model-written fields shown inside phrasing-only
   * contexts such as a `<button>` label, where block-level `<p>`/`<ul>` would
   * be invalid HTML.
   */
  inline?: boolean
  /**
   * Turns `/files/<id>` references in the rendered HTML into readable URLs (RFC 0086 §4.2).
   * Images resolve on render; links resolve on click, not eagerly — presigning every
   * attachment link in a long document produces URLs nobody follows. Absent → references
   * render/link broken, exactly today's behaviour.
   */
  resolveFile?: FileUrlResolver
}

/**
 * Render a markdown string as formatted HTML.
 *
 * Used for AI chat responses (Ask, Agent, …) which come back as markdown.
 * Styling lives in the scoped `.markdown` block in `styles/components.css`.
 *
 * The source is trusted (our own backend / model output), so the parsed HTML
 * is injected directly without an extra sanitizer dependency.
 */
export function Markdown({ content, className, animate, inline, resolveFile }: MarkdownProps) {
  const containerRef = useRef<HTMLElement | null>(null)
  const setContainer = (el: HTMLElement | null) => {
    containerRef.current = el
  }

  useEffect(() => {
    if (!resolveFile) return
    const root = containerRef.current
    if (!root) return

    const images = Array.from(root.querySelectorAll<HTMLImageElement>(`img[src^="${FILE_REF_PREFIX}"]`))
    for (const img of images) {
      const fileId = img.getAttribute('src')!.slice(FILE_REF_PREFIX.length)
      resolveFile(fileId).then((url) => {
        if (url) img.src = url
        else img.classList.add('is-broken')
      })
    }

    // Aborted on cleanup so a re-run of this effect over the same nodes (a new `resolveFile`
    // identity with unchanged `content` leaves the innerHTML in place) cannot stack a second
    // handler on a link and open it twice.
    const listeners = new AbortController()
    const links = Array.from(root.querySelectorAll<HTMLAnchorElement>(`a[href^="${FILE_REF_PREFIX}"]`))
    for (const link of links) {
      const fileId = link.getAttribute('href')!.slice(FILE_REF_PREFIX.length)
      link.addEventListener(
        'click',
        (event) => {
          event.preventDefault()
          // The tab is opened *synchronously*, inside the gesture, and navigated once the URL
          // resolves. A `window.open` from the resolver's `.then()` is asynchronous relative to
          // the click and popup blockers (Safari's especially) drop it.
          const opened = window.open('', '_blank')
          if (opened) opened.opener = null
          resolveFile(fileId).then((url) => {
            if (!url) return opened?.close()
            if (opened) opened.location.replace(url)
            else window.open(url, '_blank', 'noopener')
          })
        },
        { signal: listeners.signal }
      )
    }

    return () => listeners.abort()
  }, [content, inline, resolveFile])

  if (animate) return <AnimatedText text={content} className={className} />

  if (inline) {
    const html = marked.parseInline(content, { async: false }) as string
    return <span ref={setContainer} className={cn('markdown', className)} dangerouslySetInnerHTML={{ __html: html }} />
  }

  const html = marked.parse(content, { async: false }) as string
  return <div ref={setContainer} className={cn('markdown', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
