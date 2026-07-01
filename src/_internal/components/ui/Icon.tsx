import { cn } from '../../lib'
import type { AppIcon } from './icons'

export interface IconProps {
  icon: AppIcon
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number
  className?: string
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

export function Icon({ icon, size = 'md', className, 'aria-label': ariaLabel, 'aria-hidden': ariaHidden }: IconProps) {
  const px = typeof size === 'number' ? size : NAMED_SIZE[size]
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
      <path d={icon.path} fill="currentColor" />
    </svg>
  )
}
