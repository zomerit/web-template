import type { ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-radio-group'

export type RadioOption = { value: string; label: string; disabled?: boolean }
export type RadioSize = 'sm' | 'md' | 'lg'

export type RadioGroupProps = ComponentPropsWithoutRef<typeof Radix.Root> & {
  items: RadioOption[]
  size?: RadioSize
}
