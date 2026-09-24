import type { PanelSetLabels, PanelViewName } from './types'

export const DEFAULT_LABELS: PanelSetLabels = {
  back: 'Back',
  next: 'Next',
  finish: 'Finish',
  steps: 'Steps',
  toc: 'On this page',
  jumpTo: 'Jump to',
  stepOf: (current, total) => `Step ${current} of ${total}`,
  status: { complete: 'Complete', error: 'Has errors', warning: 'Needs attention' },
}

/** The PanelSet's own width below which a view draws its compact form (RFC 0098 §8). */
export const COMPACT_BELOW: Record<Exclude<PanelViewName, 'columns'>, number> = {
  tabs: 0,
  accordion: 0,
  timeline: 480,
  'list-detail': 560,
  'accordion-horizontal': 640,
  document: 720,
  wizard: 720,
}

/** A custom view is compact below the shell's own `md` width, measured on the set. */
export const CUSTOM_COMPACT_BELOW = 768

export const COLUMN_PX = { sm: 280, md: 320, lg: 384 } as const
export const COLUMN_GAP_PX = 16

/** The kit's viewport breakpoints (Tailwind's), used to resolve a responsive `view`. */
export const BREAKPOINT_PX = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const
