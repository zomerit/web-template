import type { ComponentType, ReactNode } from 'react'
import type { AppIcon } from '../icons'
import type { Responsive } from '../layout/types'

/** The built-in layouts a `PanelSet` can draw (RFC 0098 §6). */
export type PanelViewName =
  | 'tabs'
  | 'list-detail'
  | 'accordion'
  | 'accordion-horizontal'
  | 'document'
  | 'wizard'
  | 'timeline'
  | 'columns'

export type PanelStatus = 'complete' | 'error' | 'warning'

export type PanelProps = {
  /** The key, the URL value and the DOM id suffix. */
  id: string
  /** Accessible name, heading text, the phone "Jump to" label and the default caption. */
  title: string
  /** Replaces the *visual* title wherever a caption is drawn. */
  caption?: ReactNode
  description?: string
  icon?: AppIcon
  /** A number/string is wrapped in a neutral `Badge`; an element renders as given. */
  badge?: ReactNode
  status?: PanelStatus
  /** Timeline only. */
  date?: ReactNode
  /** Shown, not selectable. */
  disabled?: boolean
  /** Not rendered, not in the URL, not counted. */
  hidden?: boolean
  /** Wizard only — Next is disabled while `false`. Default `true`. */
  canAdvance?: boolean
  children?: ReactNode
}

/** A visible panel as the model holds it. `index` is its position among the visible panels. */
export type PanelDef = Omit<PanelProps, 'hidden' | 'children'> & { body: ReactNode; index: number }

/** Per-view settings, keyed by view name so each stays typed on its own (RFC 0098 §5). */
export type PanelViewOptions = {
  tabs?: {
    /** Fill the container's height: the strip stays put and the active body takes the rest (`flex-1 min-h-0`). */
    fill?: boolean
    /** Controls at the end of the tab row (a toolbar slot, a filter). */
    actions?: ReactNode
    /** Tweaks for a chrome-styled strip; `cn`-merged over the kit classes. */
    classNames?: { bar?: string; list?: string; trigger?: string; content?: string }
  }
  'list-detail'?: {
    /** The list is as wide as its widest row, capped here: 224 / 288 / 344px. Default `md`. */
    listWidth?: 'sm' | 'md' | 'lg'
  }
  accordion?: {
    multiple?: boolean
    variant?: 'plain' | 'cards'
    /** Controlled open panels — for a page that keeps them (stored per user, opened by a search). */
    open?: string[]
    onOpenChange?: (ids: string[]) => void
  }
  'accordion-horizontal'?: { stripWidth?: 'sm' | 'md' }
  document?: { toc?: boolean; tocPosition?: 'start' | 'end' }
  wizard?: {
    /** Default `true`: a step is reachable once every step before it is passed or `complete`. */
    linear?: boolean
    /** Runs on Next; returning `false` (or throwing) keeps the user on the step. */
    onNext?: (id: string) => boolean | void | Promise<boolean | void>
    onComplete?: () => void | Promise<void>
    finishLabel?: string
    /** Default `true`. `false` drops Back/Next: the steps' own buttons move the wizard (controlled `value`). */
    footer?: boolean
  }
  timeline?: { marker?: 'dot' | 'icon' | 'number' }
  columns?: { columnWidth?: 'sm' | 'md' | 'lg'; fill?: boolean }
}

export type PanelSetLabels = {
  back: string
  next: string
  finish: string
  /** The wizard's step list `aria-label`. */
  steps: string
  /** The document's table of contents `aria-label`. */
  toc: string
  /** The compact "Jump to" Select's `aria-label` and placeholder. */
  jumpTo: string
  stepOf: (current: number, total: number) => string
  status: Record<PanelStatus, string>
}

/** How a change of `active` came about. `scroll` changes never push history (RFC 0098 §7 rule 3). */
export type PanelChangeVia = 'user' | 'scroll'

export type PanelSetModel = {
  panels: PanelDef[]
  /** The panel in focus; `null` only when no panel is selectable. */
  active: string | null
  /** `active` came from a request (value, URL, user), not from the fallback. */
  explicit: boolean
  /** Expanded panels in `accordion`. */
  open: string[]
  /** Wizard steps advanced past with Next in this session. */
  passed: string[]
  /** A wizard `onNext`/`onComplete` is pending. */
  busy: boolean
  setActive: (id: string, via?: PanelChangeVia) => void
  setOpen: (ids: string[]) => void
  /** Drop the request: `active` falls back and the URL param is removed. */
  clear: () => void
  isReachable: (id: string) => boolean
  next: () => Promise<void>
  back: () => void
}

export type PanelViewProps = {
  model: PanelSetModel
  /** The PanelSet's own width is below this view's threshold (RFC 0098 §8). */
  compact: boolean
  labels: PanelSetLabels
  headingLevel: 2 | 3 | 4
  keepMounted: boolean
  /** A DOM id unique to this set, for a panel's section / heading. */
  idFor: (panelId: string) => string
  /** The set's `aria-label`, for the view's list of panels (tab list, step list, table of contents). */
  ariaLabel?: string
}

export type PanelSetProps = {
  view: Responsive<PanelViewName | ComponentType<PanelViewProps>>
  /** Controlled active panel. `null` = nothing requested (the fallback shows). */
  value?: string | null
  defaultValue?: string
  /** `null` only when the compact `list-detail` goes back to its list. */
  onValueChange?: (id: string | null) => void
  /** Keep the active panel in a search param (`?panel=` by default). */
  syncUrl?: boolean | { param?: string; history?: 'replace' | 'push' }
  options?: PanelViewOptions
  /** Keep inactive bodies mounted (hidden) in one-at-a-time views. */
  keepMounted?: boolean
  /** For views that draw a heading per panel. Default 2. */
  headingLevel?: 2 | 3 | 4
  labels?: Partial<Omit<PanelSetLabels, 'status'>> & { status?: Partial<PanelSetLabels['status']> }
  /** Names the view's list of panels for assistive tech — set it when more than one set is on screen. */
  'aria-label'?: string
  className?: string
  children: ReactNode
}
