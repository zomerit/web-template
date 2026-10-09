import type { SelectRadius, SelectSize } from './types'

export const SIZE: Record<
  SelectSize,
  // `caret` runs a step above `clear`: the drop-down triangle fills only the middle of its box.
  { trigger: string; item: string; icon: 'xs' | 'sm' | 'md'; caret: 'md' | 'lg'; clear: 'sm' | 'md' }
> = {
  // 44px under a finger (WCAG 2.5.5); a mouse keeps the dense sizes.
  sm: {
    trigger: 'h-8 pointer-coarse:min-h-11 px-2.5 text-xs',
    item: 'px-2.5 py-1 pointer-coarse:min-h-11 text-xs',
    icon: 'xs',
    caret: 'md',
    clear: 'sm',
  },
  md: {
    trigger: 'h-9 pointer-coarse:min-h-11 px-3 text-sm',
    item: 'px-3 py-1.5 pointer-coarse:min-h-11 text-sm',
    icon: 'sm',
    caret: 'md',
    clear: 'sm',
  },
  lg: {
    trigger: 'h-11 px-3.5 text-base',
    item: 'px-3.5 py-2 pointer-coarse:min-h-11 text-base',
    icon: 'md',
    caret: 'lg',
    clear: 'md',
  },
}

export const RADIUS: Record<SelectRadius, string> = {
  none: 'rounded-none',
  small: 'rounded',
  medium: 'rounded-lg',
  large: 'rounded-xl',
  full: 'rounded-full',
}
