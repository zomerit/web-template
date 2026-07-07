import type { ComponentProps } from 'react'
import type { Icon } from '../Icon'

export type Command = {
  /** Unique id. Contextual commands prefix with the feature name (e.g. `'tasks.new'`). */
  id: string
  /** Primary text, matched against. */
  label: string
  /** Section header ('Navigation', 'Actions'). Ungrouped commands render last. */
  group?: string
  icon?: ComponentProps<typeof Icon>['icon']
  /** Extra match terms not shown in the row. */
  keywords?: string[]
  /** Right-aligned secondary text (e.g. a path or shortcut). */
  hint?: string
  /** The palette closes itself before invoking this. */
  action: () => void
  disabled?: boolean
}
