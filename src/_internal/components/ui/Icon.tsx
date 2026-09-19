import { cn } from '../../lib'
import type { AppIcon } from './icons'

export interface IconProps {
  icon: AppIcon
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number
  className?: string
  /**
   * Render the glyph's solid (FILL 1) twin — how iOS and Material mark a *selected* nav item.
   * Falls back to the outline for glyphs with no filled variant in the registry.
   */
  filled?: boolean
  'aria-label'?: string
  'aria-hidden'?: boolean | 'true' | 'false'
}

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
      className={cn('shrink-0', className)}
      aria-label={ariaLabel}
      aria-hidden={ariaHidden ?? (ariaLabel ? undefined : true)}
    >
      <path d={d} fill="currentColor" />
    </svg>
  )
}
