import type { AppIcon } from '@internal/ui/icons'
import type { ReactNode } from 'react'

/** `trailing` is drawn after the label — a small status mark such as a `Spinner`. */
export type SegmentedItem = { value: string; label: string; icon?: AppIcon; trailing?: ReactNode }
export type SegmentedSize = 'sm' | 'md' | 'lg'
