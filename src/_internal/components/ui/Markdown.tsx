import { marked } from 'marked'
import { cn } from '../../lib'
import { AnimatedText } from './AnimatedText'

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
export function Markdown({ content, className, animate }: MarkdownProps) {
  if (animate) return <AnimatedText text={content} className={className} />
  const html = marked.parse(content, { async: false }) as string
  return <div className={cn('markdown', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
