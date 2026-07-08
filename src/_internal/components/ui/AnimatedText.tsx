import { cn } from '../../lib'

interface AnimatedTextProps {
  /** The full text streamed so far — grows as more tokens arrive. */
  text: string
  className?: string
}

/** Split into words and the whitespace between them, keeping the separators. */
function tokenize(text: string): string[] {
  return text.split(/(\s+)/)
}

/**
 * Render streaming text so each newly-arrived word fades and unblurs into place
 * (Claude Code / ChatGPT-style). Words are given stable positional keys, so
 * those already on screen never re-animate as more text streams in — only the
 * freshly-mounted tail plays the entrance once.
 *
 * Plain text only (markdown emphasis/links are not parsed) — meant for the live
 * streaming window, after which the caller swaps in a fully-formatted
 * `Markdown` render once the turn settles.
 */
export function AnimatedText({ text, className }: AnimatedTextProps) {
  return (
    <div className={cn('markdown', className)}>
      {tokenize(text).map((token, i) => {
        if (!token) return null
        // Whitespace runs carry the layout: preserve spaces, turn newlines into
        // breaks so paragraphs and list lines still separate while streaming.
        if (/^\s+$/.test(token)) {
          const segments = token.split('\n')
          return segments.map((space, j) => (
            <span key={`${i}-${j}`}>
              {j > 0 && <br />}
              {space}
            </span>
          ))
        }
        return (
          <span key={i} className="md-fade-word">
            {token}
          </span>
        )
      })}
    </div>
  )
}
