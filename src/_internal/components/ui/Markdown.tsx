import { marked } from 'marked'
import { cn } from '../../lib'

marked.setOptions({ gfm: true, breaks: true })

interface MarkdownProps {
  /** Raw markdown source. */
  content: string
  className?: string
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
export function Markdown({ content, className }: MarkdownProps) {
  const html = marked.parse(content, { async: false }) as string
  return <div className={cn('markdown', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
