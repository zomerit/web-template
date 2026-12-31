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

/** The trigger's look when it can't be changed — shared by the single and multi selects. */
export const TRIGGER_STATE = {
  // As InputText: dimmed and taking no pointer, so it neither hovers nor shows a hand cursor.
  disabled: 'disabled:opacity-50 disabled:pointer-events-none',
  // Full contrast and still focusable (the value is read, not greyed out), but nothing invites a click.
  readOnly: 'cursor-default bg-surface-sunken hover:border-input',
}

export const RADIUS: Record<SelectRadius, string> = {
  none: 'rounded-none',
  small: 'rounded',
  medium: 'rounded-lg',
  large: 'rounded-xl',
  full: 'rounded-full',
}

/** The gap a list keeps from the edge of the screen: what Radix's own select keeps. */
export const EDGE_GAP = 10
