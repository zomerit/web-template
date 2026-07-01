import { cn } from '../../../lib'

const s = {
  root: 'flex justify-center py-1.5 shrink-0',
  svg: (dim: boolean) => cn('text-border-strong', dim && 'opacity-60'),
}

/**
 * The arrow drawn between two step boxes in the stream: a short vertical line
 * with a downward arrowhead. `dim` softens it ahead of anticipated/planned steps.
 */
export function StepConnector({ dim = false }: { dim?: boolean }) {
  return (
    <div className={s.root} aria-hidden>
      <svg width="16" height="28" viewBox="0 0 16 28" fill="none" className={s.svg(dim)}>
        <path
          d="M8 0V22M8 22L3 17M8 22L13 17"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          {...(dim ? { strokeDasharray: '3 3' } : {})}
        />
      </svg>
    </div>
  )
}
