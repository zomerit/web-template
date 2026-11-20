import type { AppIcon } from '@internal/ui/icons'

export type SelectSize = 'sm' | 'md' | 'lg'
export type SelectRadius = 'none' | 'small' | 'medium' | 'large' | 'full'

export type SelectOption = {
  /** Stable value emitted on change. */
  value: string
  /** Visible label. */
  label: string
  /** Optional leading icon — passed as a component, rendered via <Icon>. */
  icon?: AppIcon
  /** Disable selection of this single item. */
  disabled?: boolean
  /** Free-text used by the search row; defaults to `label`. */
  keywords?: string
}

/** A separator between item groups. */
export type SelectSeparator = { separator: true }

/** A non-selectable group heading. */
export type SelectGroupLabel = { groupLabel: string }

export type SelectItem = SelectOption | SelectSeparator | SelectGroupLabel

type SelectBaseProps = {
  items: SelectItem[]

  /** Placeholder shown when nothing is selected (muted). */
  placeholder?: string

  size?: SelectSize
  radius?: SelectRadius

  /** Force / suppress the search row. Default 'auto'. */
  search?: boolean | 'auto'
  /** Threshold for 'auto' search. Default 8. */
  searchThreshold?: number
  searchPlaceholder?: string

  /** Tint the trigger when a value is selected (filter affordance). */
  tintWhenSelected?: boolean

  /**
   * Accessible name for the trigger. Without one the trigger is named by whatever is currently
   * selected, so a filter's name changes as it is used — set this whenever more than one select
   * can be on screen, and always for a filter.
   */
  'aria-label'?: string
  /** Wire a `<label htmlFor>` and a hint/error to the field (Form does both — WCAG 1.3.1, 3.3.1). */
  id?: string
  'aria-describedby'?: string

  // ── remote search (RFC 0151 §4.2) ──
  /**
   * Set → the kit stops filtering `items`; the app answers each search (debounced, 250 ms) by
   * passing new ones, and sets `loading` while it asks. The search row always shows.
   */
  onSearch?: (text: string) => void
  /** Called when the list is scrolled to its end: append the next page to `items`. */
  onLoadMore?: () => void
  /** The chosen option, so its label still shows when `items` no longer holds it. */
  selectedOption?: SelectOption | null
  /** The chosen options (multiple), for the same reason. */
  selectedOptions?: SelectOption[]

  disabled?: boolean
  /** Show the value without letting it change: no list opens, no caret or clear button, still focusable. */
  readOnly?: boolean
  /** Without `onSearch`, a loading select is locked. With it, the list says it is searching. */
  loading?: boolean
  className?: string
  /** Render the listbox into this container instead of a portal. */
  container?: HTMLElement | null
}

export type SingleSelectProps = SelectBaseProps & {
  multiple?: false
  value?: string
  defaultValue?: string
  onValueChange?: (value: string | undefined) => void
  /** Allow clearing the current value back to empty. Default false. */
  clearable?: boolean
}

export type MultiSelectProps = SelectBaseProps & {
  multiple: true
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
  /** Trigger label when n>1 selected. Default `${n} selected`. */
  summary?: (selected: SelectOption[]) => string
}

export type SelectProps = SingleSelectProps | MultiSelectProps

export function isSelectOption(item: SelectItem): item is SelectOption {
  return !('separator' in item) && !('groupLabel' in item)
}
