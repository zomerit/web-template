import type { ComponentPropsWithoutRef } from 'react'
import { useId } from 'react'
import * as Radix from '@radix-ui/react-radio-group'
import { cn } from '@internal/lib'
import type { RadioSize } from './types'

const DOT_SIZE: Record<RadioSize, string> = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
}

const INDICATOR_SIZE: Record<RadioSize, string> = {
  sm: 'w-1.5 h-1.5',
  md: 'w-2 h-2',
  lg: 'w-2.5 h-2.5',
}

interface RadioProps extends ComponentPropsWithoutRef<typeof Radix.Item> {
  label?: string
  size?: RadioSize
}

export function Radio({ label, size = 'md', className, id, ...props }: RadioProps) {
  // Without an id the label's htmlFor dangles — the radio gets no accessible
  // name and clicking the label does nothing (RadioGroup never passes ids).
  const autoId = useId()
  const resolvedId = id ?? autoId
  return (
    <div className="flex items-center gap-2">
      <Radix.Item
        id={resolvedId}
        className={cn(
          'hit-area rounded-full border border-input bg-surface shrink-0 outline-none transition-colors duration-fast cursor-pointer',
          'hover:border-primary focus-visible:ring-2 focus-visible:ring-ring',
          'data-[state=checked]:border-primary',
          DOT_SIZE[size],
          className
        )}
        {...props}
      >
        <Radix.Indicator className="flex items-center justify-center w-full h-full">
          <span className={cn('rounded-full bg-primary', INDICATOR_SIZE[size])} />
        </Radix.Indicator>
      </Radix.Item>
      {label && (
        <label htmlFor={resolvedId} className="text-sm text-foreground cursor-pointer select-none">
          {label}
        </label>
      )}
    </div>
  )
}
