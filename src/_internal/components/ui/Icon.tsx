import { cn } from '../../lib'
import { ArrowBackIosNew, ArrowForwardIos, ChevronLeft, ChevronRight, type AppIcon } from './icons'

export interface IconProps {
  icon: AppIcon
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number
  className?: string
  /**
   * Render the glyph's solid (FILL 1) twin — how iOS and Material mark a *selected* nav item.
   * Falls back to the outline for glyphs with no filled variant in the registry.
   */
  filled?: boolean
  /**
   * Flip the glyph in a right-to-left language (RFC 0151 §4.1) — for an arrow that means back,
   * forward, previous or next. The kit's own chevrons and back/forward arrows flip by themselves.
   */
  mirror?: boolean
  'aria-label'?: string
  'aria-hidden'?: boolean | 'true' | 'false'
}

/** Glyphs that point the reading direction: in Arabic or Hebrew "next" points left. */
const DIRECTIONAL = new Set<AppIcon>([ArrowBackIosNew, ArrowForwardIos, ChevronLeft, ChevronRight])

const NAMED_SIZE: Record<string, number> = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
}

export function Icon({
  icon,
  size = 'md',
  className,
  filled = false,
  mirror,
  'aria-label': ariaLabel,
  'aria-hidden': ariaHidden,
}: IconProps) {
  const px = typeof size === 'number' ? size : NAMED_SIZE[size]
  const d = (filled && icon.filled) || icon.path
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 -960 960 960"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', (mirror ?? DIRECTIONAL.has(icon)) && 'rtl:-scale-x-100', className)}
      aria-label={ariaLabel}
      aria-hidden={ariaHidden ?? (ariaLabel ? undefined : true)}
    >
      <path d={d} fill="currentColor" />
    </svg>
  )
}
